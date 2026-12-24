import { readFileSync } from "node:fs";
import { basename } from "node:path";
import type { Root } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import {
  itemManifest,
  LessonCodeError,
  lessonFiles,
  parseLessonCode,
  splitCommand,
} from "@/components/learn/lesson-code";
import { lessonMarkdown } from "@/components/learn/lesson-markdown";
import {
  applyFiles,
  type LessonFiles,
  pathClash,
  projectBefore,
  type ProjectFile,
} from "@/components/learn/project";
import { remarkLessonCode } from "@/components/learn/remark-lesson-code";
import { lessonPlace } from "../scripts/check-projects";

const problemsOf = (source: string) => {
  try {
    parseLessonCode(source);
  } catch (error) {
    if (error instanceof LessonCodeError) return error.problems;
    throw error;
  }
  return [];
};

const terminal = (inner: string, props = "") =>
  `<Terminal${props}>\n\n${inner}\n\n</Terminal>`;
const sh = (code: string) => `\`\`\`sh\n${code}\n\`\`\``;

describe("splitCommand", () => {
  it("splits on spaces and keeps quoted text whole", () => {
    expect(splitCommand("cargo add serde@=1.0.228 --features derive")).toEqual({
      words: ["cargo", "add", "serde@=1.0.228", "--features", "derive"],
    });
    expect(
      splitCommand(
        `python -c "import rust_bpe; print(rust_bpe.train('the cat', 4))"`,
      ),
    ).toEqual({
      words: [
        "python",
        "-c",
        "import rust_bpe; print(rust_bpe.train('the cat', 4))",
      ],
    });
    expect(splitCommand(`echo 'a "b"' x""y`)).toEqual({
      words: ["echo", 'a "b"', "xy"],
    });
  });

  it("rejects what a shell would read differently", () => {
    for (const line of [
      "cargo build && cargo run",
      "cargo test | grep ok",
      "cargo run > out.txt",
      "cargo run; cargo test",
      "pip install target/wheels/*.whl",
      "echo $HOME",
      'echo "$HOME"',
      "cd ~/bpe",
      ".venv\\Scripts\\activate",
      "cargo add serde --features derive,std",
      "echo 'unclosed",
      "   ",
    ]) {
      expect(splitCommand(line), line).toHaveProperty("error");
    }
  });
});

describe("<Terminal>", () => {
  it("reads commands, output and props", () => {
    const { items } = parseLessonCode(
      terminal(
        `${sh("cargo new bpe\ncd bpe\n\ncargo run")}\n\n\`\`\`text output\nHello, world!\n\`\`\`\n\nIf not, open a new terminal.`,
      ),
    );
    expect(items).toEqual([
      {
        kind: "terminal",
        line: 1,
        commands: ["cargo new bpe", "cd bpe", "cargo run"],
        output: "Hello, world!",
      },
    ]);
    expect(itemManifest(items)).toEqual([]);

    const [failing] = parseLessonCode(
      terminal(sh("cargo test"), ' exit="101" expect="E0277"'),
    ).items;
    expect(failing).toMatchObject({ exit: 101, expect: "E0277" });
  });

  it("keeps a Windows form of the commands, never checked as a shell line", () => {
    const [item] = parseLessonCode(
      terminal(
        `${sh("python3 -m venv .venv")}\n\n\`\`\`powershell\npy -m venv .venv\n\`\`\``,
      ),
    ).items;
    expect(item).toMatchObject({
      commands: ["python3 -m venv .venv"],
      powershell: ["py -m venv .venv"],
    });
    expect(
      problemsOf(
        terminal(
          `${sh("a")}\n\n\`\`\`powershell\nb\n\`\`\`\n\n\`\`\`powershell\nc\n\`\`\``,
        ),
      ),
    ).toEqual(["line 11: <Terminal> has two ```powershell fences."]);
  });

  it("lets an ignored Terminal use the shell", () => {
    expect(
      problemsOf(terminal(sh("pip install target/wheels/*.whl"), " ignore")),
    ).toEqual([]);
    expect(problemsOf(terminal(sh("pip install target/wheels/*.whl")))).toEqual(
      [
        expect.stringContaining(
          'can\'t run without a shell ("*" outside quotes)',
        ),
      ],
    );
  });

  it("reports every authoring problem", () => {
    expect(
      problemsOf(
        terminal(
          "```bash\ncargo run\n```\n\n```text output\na\n```\n\n```text output\nb\n```",
          ' exit="0" expect="0277"',
        ),
      ),
    ).toEqual([
      'line 1: <Terminal expect="0277"> must be an error code like E0277.',
      'line 1: <Terminal exit="0"> must be a nonzero exit code, like exit="101".',
      'line 3: <Terminal> fence must be ```sh (the commands), ```powershell (the same on Windows) or ```text output, got "bash".',
      "line 11: <Terminal> has two ```text output fences.",
      "line 1: <Terminal> needs a ```sh fence with a command.",
    ]);
  });
});

const files = (inner: string, props = "") =>
  `<Files${props}>\n\n${inner}\n\n</Files>`;

describe("<Terminal> output and exit", () => {
  it("wants output that says something, and a reason for exit", () => {
    expect(
      problemsOf(terminal(`${sh("cargo run")}\n\n\`\`\`text output\n\n\`\`\``)),
    ).toEqual([expect.stringContaining("text output fence is empty")]);
    expect(
      problemsOf(
        terminal(`${sh("cargo run")}\n\n\`\`\`text output\n[..]\n\`\`\``),
      ),
    ).toEqual([expect.stringContaining("only [..] matches anything")]);
    expect(problemsOf(terminal(sh("cargo test"), ' exit="101"'))).toEqual([
      expect.stringContaining('also needs expect="EXXXX" or a text output'),
    ]);
  });
});

describe("<Files>", () => {
  it("reads whole files by path, with highlights allowed", () => {
    const { items, prose } = parseLessonCode(
      files(
        '```toml title="Cargo.toml" {6-7}\n[package]\n```\n\n```rust title="src/lib.rs"\nmod vocab;\n```',
        " solution",
      ),
    );
    // Rust in Files is project code, not a prose block to compile alone.
    expect(prose).toEqual([]);
    expect(items).toEqual([
      {
        kind: "files",
        line: 1,
        solution: true,
        files: [
          { path: "Cargo.toml", code: "[package]" },
          { path: "src/lib.rs", code: "mod vocab;" },
        ],
      },
    ]);
  });

  it("wants a safe title on every fence and nothing else inside", () => {
    expect(
      problemsOf(
        files(
          [
            "```rust\nfn a() {}\n```",
            '```rust title="../x.rs"\n```',
            '```rust title="/abs.rs"\n```',
            '```rust title="src/./a.rs"\n```',
            '```rust title="src/a.rs" ignore\n```',
            '```rust title="src/a.rs"\n```',
            "Some prose.",
          ].join("\n\n"),
        ),
      ),
    ).toEqual([
      'line 3: <Files> fence needs title="path/to/file".',
      'line 7: <Files> path "../x.rs" must be relative to the project, with / and no "." or ".." parts.',
      'line 10: <Files> path "/abs.rs" must be relative to the project, with / and no "." or ".." parts.',
      'line 13: <Files> path "src/./a.rs" must be relative to the project, with / and no "." or ".." parts.',
      'line 16: <Files> fence takes only title="…" and {line} highlights, got "ignore".',
      'line 19: <Files> has "src/a.rs" twice.',
      "line 22: <Files> holds only code fences; put prose before or after it.",
    ]);
    expect(problemsOf("<Files>\n</Files>")).toEqual([
      "line 1: <Files> needs at least one fence.",
    ]);
    expect(
      problemsOf(
        files(
          [
            '```toml title="Cargo.lock"\n```',
            '```rust title="src/Lib.rs"\n```',
            '```rust title="src/lib.rs"\n```',
            '```rust title="tests"\n```',
            '```rust title="tests/a.rs"\n```',
          ].join("\n\n"),
        ),
      ),
    ).toEqual([
      expect.stringContaining("can't show Cargo.lock"),
      'line 9: <Files> has "src/Lib.rs" and "src/lib.rs", which differ only in case.',
      'line 15: <Files> has "tests" as a file and as the folder of "tests/a.rs".',
    ]);
  });
});

describe("remarkLessonCode for local blocks", () => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkLessonCode);
  const run = (source: string) =>
    processor.runSync(processor.parse(source)) as Root;
  const element = (tree: Root) => {
    const node = tree.children[0];
    if (node.type !== "mdxJsxFlowElement") throw new Error("no element");
    const attrs = Object.fromEntries(
      node.attributes.flatMap((a) =>
        a.type === "mdxJsxAttribute" ? [[a.name, a.value]] : [],
      ),
    );
    return { attrs, children: node.children };
  };

  it("moves a Terminal's fences onto props and keeps the help text", () => {
    const { attrs, children } = element(
      run(
        terminal(
          `${sh("cargo test")}\n\n\`\`\`text output\nok\n\`\`\`\n\nHelp.`,
          ' exit="101"',
        ),
      ),
    );
    expect(
      element(
        run(
          terminal(
            `${sh("source .venv/bin/activate")}\n\n\`\`\`powershell\n.venv\\Scripts\\Activate.ps1\n\`\`\``,
            " ignore",
          ),
        ),
      ).attrs,
    ).toMatchObject({ powershell: ".venv\\Scripts\\Activate.ps1" });
    expect(attrs).toMatchObject({
      commands: "cargo test",
      output: "ok",
      exit: "101",
    });
    expect(children.map((c) => c.type)).toEqual(["paragraph"]);
  });

  it("gives Files its paths and keeps the fences for Shiki", () => {
    const { attrs, children } = element(
      run(files('```rust title="a.rs"\n```\n\n```rust title="b/c.rs"\n```')),
    );
    expect(attrs.paths).toBe("a.rs\nb/c.rs");
    expect(children).toHaveLength(2);
  });
});

describe("pathClash", () => {
  it("finds paths that can't share one folder", () => {
    expect(pathClash(["Cargo.toml", "src/lib.rs", "src/vocab.rs"])).toBeNull();
    expect(pathClash(["a.rs", "a.rs"])).toBe('has "a.rs" twice');
    expect(pathClash(["src/a.rs", "src"])).toBe(
      'has "src" as a file and as the folder of "src/a.rs"',
    );
  });
});

describe("projectBefore", () => {
  const f = (path: string, code: string): ProjectFile => ({ path, code });
  const lessons: LessonFiles[] = [
    { slug: "save", stage: 5, order: 3, files: [[f("src/lib.rs", "v3")]] },
    {
      slug: "setup",
      stage: 5,
      order: 1,
      files: [[f("src/main.rs", "v1"), f("Cargo.toml", "toml")]],
    },
    {
      slug: "side-trip",
      stage: 5,
      order: 2,
      optional: true,
      files: [[f("src/cli.rs", "never")]],
    },
    {
      slug: "split",
      stage: 5,
      order: 2,
      files: [[f("src/lib.rs", "stub")], [f("src/lib.rs", "v2")]],
    },
    { slug: "browser", stage: 4, order: 1, files: [] },
  ];

  it("applies earlier main-line lessons in course order, later blocks winning", () => {
    expect(projectBefore(lessons, "save")).toEqual([
      f("Cargo.toml", "toml"),
      f("src/lib.rs", "v2"),
      f("src/main.rs", "v1"),
    ]);
    expect(projectBefore(lessons, "setup")).toEqual([]);
    expect(projectBefore(lessons, "missing")).toEqual([]);
  });

  it("replaces a file whole", () => {
    const state = new Map([["a", f("a", "old")]]);
    applyFiles(state, [f("a", "new"), f("b", "b")]);
    expect([...state.values()]).toEqual([f("a", "new"), f("b", "b")]);
  });

  it("counts a checked Terminal's download as a file, replacing the old one", () => {
    const url =
      "https://raw.githubusercontent.com/bhimrazy/bhimraj.com.np/main/apps/web/data/rust/corpus.txt";
    const { items } = parseLessonCode(
      [
        terminal(sh(`curl -L -o corpus.txt ${url}`)),
        terminal(sh(`curl -L -o other.txt ${url}`), " ignore"),
      ].join("\n\n"),
    );
    const downloaded = { path: "corpus.txt", code: "", url };
    expect(lessonFiles(items)).toEqual([[downloaded]]);
    const course: LessonFiles[] = [
      {
        slug: "save",
        stage: 5,
        order: 1,
        files: [[f("Cargo.toml", "toml"), f("corpus.txt", "the cat")]],
      },
      { slug: "measure", stage: 6, order: 1, files: lessonFiles(items) },
      { slug: "faster", stage: 6, order: 2, files: [] },
    ];
    expect(projectBefore(course, "faster")).toEqual([
      f("Cargo.toml", "toml"),
      downloaded,
    ]);
  });

  it("builds the fixture course's project from its Files blocks", () => {
    // Named one by one so knip sees the fixtures are used.
    const fixture = [
      new URL("./fixtures/learn/local/rust/install-rust.mdx", import.meta.url),
      new URL(
        "./fixtures/learn/local/rust/library-and-modules.mdx",
        import.meta.url,
      ),
      new URL("./fixtures/learn/local/rust/save-and-load.mdx", import.meta.url),
    ].map((url) => {
      const source = readFileSync(url, "utf8");
      const place = lessonPlace(source);
      if (!place) throw new Error(`${url}: no stage or order`);
      const { items } = parseLessonCode(source);
      return {
        ...place,
        slug: basename(url.pathname, ".mdx"),
        files: lessonFiles(items),
      };
    });
    const paths = projectBefore(fixture, "save-and-load").map((x) => x.path);
    expect(paths).toEqual([
      "Cargo.toml",
      "src/lib.rs",
      "src/main.rs",
      "src/tokenizer.rs",
      "src/training.rs",
      "src/vocab.rs",
      "tests/merges.rs",
    ]);
    // 5.2 broke main.rs on purpose, then put it back.
    const main = projectBefore(fixture, "save-and-load").find(
      (x) => x.path === "src/main.rs",
    );
    expect(main?.code).not.toContain("bpe::training::merge");
  });
});

describe("lessonMarkdown for local blocks", () => {
  const md = lessonMarkdown(
    [
      terminal(
        `${sh("cargo test")}\n\n\`\`\`text output\nfinished in [..]\n\`\`\`\n\nOpen a new terminal.`,
      ),
      files('```rust title="src/lib.rs"\nmod vocab;\n```'),
      files('```rust title="src/vocab.rs"\nSOLUTION-SECRET\n```', " solution"),
      terminal(sh("cargo build"), ' expect="E0603"'),
      terminal(
        `${sh("python3 -m venv .venv")}\n\n\`\`\`powershell\npy -m venv .venv\n\`\`\``,
      ),
      '<Hints>\n<Hint title="Where to look">ONE</Hint>\n<Hint title="What to use">TWO</Hint>\n<Hint title="Nearly the code">THREE-SECRET</Hint>\n</Hints>',
    ].join("\n\n"),
    { title: "T", summary: "S" },
  );

  it("gives commands, expected output and the help text", () => {
    expect(md).toContain("Run:\n\n```sh\ncargo test\n```");
    expect(md).toContain("You should see:\n\n```text\nfinished in …\n```");
    expect(md).toContain("If you see something else:\n\nOpen a new terminal.");
  });

  it("says when the learner's own output will differ", () => {
    const timed = lessonMarkdown(
      terminal(
        `${sh("uv run x.py")}\n\n\`\`\`text output\n8 ms\n\`\`\``,
        " ignore fresh",
      ),
      { title: "T", summary: "S" },
    );
    expect(timed).toContain(
      "You should see something like this:\n\n```text\n8 ms",
    );
  });

  it("gives the Windows form after the commands", () => {
    expect(md).toContain(
      "Run:\n\n```sh\npython3 -m venv .venv\n```\n\nOn Windows (PowerShell):\n\n```powershell\npy -m venv .venv\n```",
    );
  });

  it("says when a command fails on purpose", () => {
    expect(md).toContain(
      "Run (it fails on purpose, with E0603):\n\n```sh\ncargo build\n```",
    );
  });

  it("numbers stand-alone hints and keeps the third on the page", () => {
    expect(md).toContain("**Hint 1: Where to look**\n\nONE");
    expect(md).toContain("**Hint 2: What to use**\n\nTWO");
    expect(md).not.toContain("THREE-SECRET");
  });

  it("gives each file under its path and leaves out solutions", () => {
    expect(md).toContain("File `src/lib.rs`:\n\n```rust\nmod vocab;\n```");
    expect(md).not.toContain("SOLUTION-SECRET");
  });
});
