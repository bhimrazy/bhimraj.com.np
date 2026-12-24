import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { lessonFiles, parseLessonCode } from "@/components/learn/lesson-code";
import { download } from "@/components/learn/project";
import {
  type CommandRun,
  checkLesson,
  checkProjects,
  disallowed,
  judgeTerminal,
  lessonPlace,
  matchOutput,
  normalizeOutput,
  type ProjectLesson,
  type Runner,
} from "../scripts/check-projects";

describe("normalizeOutput", () => {
  it("drops colours, CRLF, edge spaces and blank lines", () => {
    expect(
      normalizeOutput(
        "\u001b[1m\u001b[32m   Compiling\u001b[0m bpe\r\n\r\n  test a ... ok  \n",
      ),
    ).toEqual(["Compiling bpe", "test a ... ok"]);
  });
});

describe("matchOutput", () => {
  const cargoTest = `   Compiling bpe v0.1.0 (/tmp/x/bpe)
    Finished \`test\` profile [unoptimized + debuginfo] target(s) in 0.21s
     Running unittests src/lib.rs (/tmp/target/debug/deps/bpe-1234)

running 2 tests
test vocab::tests::decodes_text ... ok
test vocab::tests::reports_an_unknown_id ... ok

test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
`;

  it("finds expected lines in order, skipping lines in between", () => {
    expect(
      matchOutput(
        "test vocab::tests::decodes_text ... ok\n\ntest result: ok. 2 passed; [..]",
        cargoTest,
      ),
    ).toEqual({ ok: true, lines: 2 });
  });

  it("matches [..] within one line only, and the whole line", () => {
    expect(matchOutput("Compiling bpe v0.1.0 ([..])", cargoTest).ok).toBe(true);
    expect(matchOutput("[..]finished in [..]s", cargoTest).ok).toBe(true);
    // A part of a line is not enough.
    expect(matchOutput("2 passed", cargoTest)).toEqual({
      ok: false,
      missing: "2 passed",
    });
    // Regex characters are literal.
    expect(matchOutput("test result: ok. 2 passed.*", cargoTest).ok).toBe(
      false,
    );
  });

  it("fails on the first line out of order", () => {
    expect(
      matchOutput(
        "test result: ok. 2 passed; [..]\ntest vocab::tests::decodes_text ... ok",
        cargoTest,
      ),
    ).toEqual({ ok: false, missing: "test vocab::tests::decodes_text ... ok" });
  });
});

describe("disallowed", () => {
  it("lets cargo, rustc, maturin, python, cd and known downloads through", () => {
    expect(disallowed(["cargo", "test"])).toBeNull();
    expect(disallowed(["cargo", "run", "--release"])).toBeNull();
    expect(disallowed(["rustc", "--version"])).toBeNull();
    expect(disallowed(["maturin", "develop", "--release"])).toBeNull();
    expect(disallowed(["python", "-m", "venv", ".venv"])).toBeNull();
    expect(disallowed(["python", "compare.py", "../corpus.txt"])).toBeNull();
    expect(disallowed(["pip", "install", "maturin==1.16.0"])).toBeNull();
    expect(disallowed(["maturin", "--version"])).toBeNull();
    expect(disallowed(["cd", "bpe"])).toBeNull();

    expect(disallowed(["cargo", "install", "ripgrep"])).toBe(
      "cargo may run only new, init, add, build, check, run, test, --version",
    );
    expect(disallowed(["python", "-W", "x.py"])).toContain("may run only");
    expect(disallowed(["python", "../x.py"])).toContain("may run only");
    expect(disallowed(["pip", "download", "x"])).toContain("may run only");
  });

  it("lets mkdir make one folder and uv run one script in it", () => {
    expect(disallowed(["mkdir", "tiny-server"])).toBeNull();
    expect(disallowed(["uv", "run", "talk.py"])).toBeNull();
    for (const args of [[], ["-p", "a/b"], ["../x"], ["/tmp/x"], ["a", "b"]]) {
      expect(disallowed(["mkdir", ...args]), args.join(" ")).toContain(
        "mkdir may only",
      );
    }
    for (const args of [
      ["add", "numpy"],
      ["run", "python"],
      ["run", "../x.py"],
      ["run", "--with", "numpy", "x.py"],
      ["tool", "install", "x"],
    ]) {
      expect(disallowed(["uv", ...args]), args.join(" ")).toContain(
        "uv may only run",
      );
    }
  });

  it("keeps pip to pinned names and python -m to venv", () => {
    expect(disallowed(["pip", "install", "maturin==1.16.0"])).toBeNull();
    for (const args of [
      [],
      ["maturin"],
      ["maturin>=1.16"],
      ["-r", "requirements.txt"],
      ["-e", "."],
      ["--index-url", "https://example.com", "maturin==1.16.0"],
      ["https://example.com/maturin.whl"],
      ["git+https://github.com/PyO3/maturin"],
      ["./maturin.whl"],
    ]) {
      expect(disallowed(["pip", "install", ...args]), args.join(" ")).toBe(
        "pip install takes only name==version",
      );
    }
    expect(disallowed(["python", "-m", "pip", "install", "x==1"])).toBe(
      "python -m may run only venv <name>",
    );
    for (const name of ["--clear", "../v", "/tmp/v"]) {
      expect(disallowed(["python3", "-m", "venv", name])).toContain("venv");
    }
    expect(disallowed(["python3", "-m", "venv", "--clear", ".venv"])).toContain(
      "venv",
    );
    expect(disallowed(["source", ".venv/bin/activate"])).toBeNull();
    expect(disallowed(["source", "setup.sh"])).toContain("source may only");
    expect(disallowed(["wget", "https://example.com"])).toContain(
      "wget is not one of",
    );
    expect(disallowed(["cd"])).toBe("cd takes one folder");
    expect(disallowed(["cd", ".."])).toBeNull();
    expect(disallowed(["cargo", "new", "/tmp/x"])).toContain("outside");
    expect(disallowed(["cargo", "new", "../../x"])).toContain("outside");
    expect(
      disallowed(["cargo", "run", "--manifest-path=../x/Cargo.toml"]),
    ).toContain("outside");
  });
});

const CORPUS_URL =
  "https://raw.githubusercontent.com/bhimrazy/bhimraj.com.np/main/apps/web/data/rust/corpus.txt";

describe("download", () => {
  it("knows the corpus URL and nothing else", () => {
    const words = ["curl", "-L", "-o", "corpus.txt", CORPUS_URL];
    expect(download(words)).toEqual({
      name: "corpus.txt",
      source: "data/rust/corpus.txt",
    });
    expect(disallowed(words)).toBeNull();
    for (const other of [
      ["curl", "-L", "-o", "corpus.txt", "https://example.com/x.txt"],
      ["curl", "-L", "-o", "../corpus.txt", CORPUS_URL],
      ["curl", "-o", "corpus.txt", CORPUS_URL],
      ["curl", "-L", "-o", "corpus.txt", CORPUS_URL, "-k"],
      ["curl", "-L", "-o", "corpus.txt", "constructor"],
      ["curl", "-L", "-o", "corpus.txt", "__proto__"],
    ]) {
      expect(download(other), other.join(" ")).toBeNull();
      expect(disallowed(other)).toContain("curl may only fetch");
    }
  });
});

describe("judgeTerminal", () => {
  const run = (code: number, output = "", command = "cargo test") =>
    ({ command, code, output, timedOut: false }) satisfies CommandRun;
  const one = { commands: ["cargo test"] };

  it("wants every command to succeed and the output to match", () => {
    const item = {
      commands: ["cargo new bpe", "cd bpe", "cargo run"],
      output: "Hello, world!",
    };
    expect(
      judgeTerminal(item, [
        run(0, "Created", "cargo new bpe"),
        run(0, "Hello, world!", "cargo run"),
      ]),
    ).toEqual({ ok: true, detail: "output matches 1 line(s)" });
    expect(judgeTerminal({ ...one, output: "bye" }, [run(0, "hi")])).toEqual({
      ok: false,
      detail: expect.stringContaining('no line matching "bye"'),
    });
  });

  // The checker stops at the first failing command, so its runs end there.
  it("fails a Terminal whose earlier command failed, even with exit set", () => {
    const item = {
      commands: ["cargo build", "cargo run"],
      exit: 101,
      expect: "E0603",
    };
    const e0603 = "error[E0603]: module `training` is private\n";
    expect(judgeTerminal(item, [run(101, e0603, "cargo build")])).toMatchObject(
      {
        ok: false,
        detail: expect.stringContaining("`cargo build` exited with 101"),
      },
    );
  });

  it("checks a failure the lesson shows on purpose", () => {
    const e0603 =
      "error[E0603]: module `training` is private\n --> src/main.rs:17:27\n";
    expect(
      judgeTerminal({ ...one, expect: "E0603" }, [run(101, e0603)]),
    ).toEqual({ ok: true, detail: "fails with E0603" });
    expect(
      judgeTerminal({ ...one, expect: "E0277" }, [run(101, e0603)]),
    ).toMatchObject({
      ok: false,
      detail: expect.stringContaining("got E0603"),
    });
    expect(judgeTerminal({ ...one, exit: 101 }, [run(0)])).toMatchObject({
      ok: false,
    });
    expect(judgeTerminal({ ...one, exit: 101 }, [run(1)])).toMatchObject({
      ok: false,
      detail: expect.stringContaining("exit with 101, got 1"),
    });
    expect(judgeTerminal({ ...one, expect: "E0603" }, [run(0)])).toMatchObject({
      ok: false,
      detail: expect.stringContaining("to fail"),
    });
  });

  it("fails a command that ran too long, flooded or crashed", () => {
    expect(judgeTerminal(one, [{ ...run(1), timedOut: true }])).toEqual({
      ok: false,
      detail: "`cargo test` ran too long",
    });
    expect(judgeTerminal(one, [{ ...run(1), tooLong: true }])).toMatchObject({
      ok: false,
      detail: expect.stringContaining("printed more than"),
    });
    expect(
      judgeTerminal({ ...one, exit: 1 }, [{ ...run(1), signal: "SIGSEGV" }]),
    ).toEqual({ ok: false, detail: "`cargo test` was killed by SIGSEGV" });
  });
});

describe("lessonPlace", () => {
  it("reads stage, order and optional from frontmatter", () => {
    expect(
      lessonPlace(
        "---\ntitle: X\nstage: 5\norder: 2\noptional: true\n---\nbody",
      ),
    ).toEqual({ stage: 5, order: 2, optional: true });
    expect(lessonPlace("---\nstage: 5\norder: 1\n---\n")).toEqual({
      stage: 5,
      order: 1,
      optional: false,
    });
    expect(lessonPlace("no frontmatter")).toBeNull();
  });
});

describe("checkLesson and checkProjects", () => {
  const dirs: string[] = [];
  const temp = async () => {
    const dir = await mkdtemp(join(tmpdir(), "check-projects-test-"));
    dirs.push(dir);
    return dir;
  };
  afterAll(async () => {
    for (const dir of dirs) await rm(dir, { recursive: true, force: true });
  });

  const lesson = (body: string): ProjectLesson => {
    const { items } = parseLessonCode(body);
    return {
      file: "x.mdx",
      slug: "x",
      stage: 5,
      order: 1,
      items,
      files: lessonFiles(items),
    };
  };
  const terminal = (commands: string, props = "") =>
    `<Terminal${props}>\n\n\`\`\`sh\n${commands}\n\`\`\`\n\n</Terminal>`;
  const cargoToml =
    '<Files>\n\n```toml title="Cargo.toml"\n[package]\n```\n\n</Files>';
  const ok: Runner = async () => ({ code: 0, output: "", timedOut: false });
  const options = (run: Runner, lockDir: string | null = null) => ({
    targetDir: "/unused",
    lockDir,
    venv: "/unused-venv",
    run,
    deadline: Date.now() + 60_000,
  });

  it("keeps cd inside the project", async () => {
    const [result] = await checkLesson(
      lesson(terminal("cd ..\ncargo run")),
      [],
      options(ok),
      await temp(),
    );
    expect(result).toMatchObject({
      ok: false,
      detail: "`cd ..`: no such folder in the project",
    });
  });

  it("builds each course's project in its own folder", async () => {
    const course = join(await temp(), "llm-server");
    await mkdir(course);
    const front = (order: number) => `---\nstage: 2\norder: ${order}\n---\n\n`;
    const model =
      '<Files>\n\n```python title="model.py"\nprint(1)\n```\n\n</Files>';
    await writeFile(join(course, "a.mdx"), `${front(1)}${model}`);
    await writeFile(
      join(course, "b.mdx"),
      `${front(2)}${terminal("uv run model.py")}`,
    );
    const folders: string[] = [];
    const run: Runner = async (_words, cwd) => {
      if (existsSync(join(cwd, "model.py"))) folders.push(basename(cwd));
      return { code: 0, output: "", timedOut: false };
    };
    const report = await checkProjects(
      [join(course, "a.mdx"), join(course, "b.mdx")],
      {
        courseDir: course,
        base: course,
        targetDir: "/unused",
        run,
        workRoot: await temp(),
      },
    );
    expect(report.results).toMatchObject([{ ok: true }]);
    expect(folders).toEqual(["tiny-server"]);
  });

  it("copies the course's locks in once their crate exists", async () => {
    const locks = await temp();
    await writeFile(join(locks, "Cargo.lock"), "# lock\n");
    await mkdir(join(locks, "bpe-py"));
    await writeFile(join(locks, "bpe-py/Cargo.lock"), "# py lock\n");
    await mkdir(join(locks, "other"));
    await writeFile(join(locks, "other/Cargo.lock"), "# unused\n");
    const seen: string[] = [];
    const run: Runner = async (_words, cwd) => {
      for (const lock of [
        "Cargo.lock",
        "bpe-py/Cargo.lock",
        "other/Cargo.lock",
      ]) {
        if (existsSync(join(cwd, lock))) seen.push(lock);
      }
      return { code: 0, output: "", timedOut: false };
    };
    const work = await temp();
    await mkdir(join(work, "bpe"));
    const pyToml =
      '<Files>\n\n```toml title="bpe-py/Cargo.toml"\n[package]\n```\n\n</Files>';
    const results = await checkLesson(
      lesson(`${cargoToml}\n\n${pyToml}\n\n${terminal("cd bpe\ncargo build")}`),
      [],
      options(run, locks),
      work,
    );
    expect(results).toMatchObject([{ ok: true }]);
    // No Cargo.toml in other/, so no lock there.
    expect(seen).toEqual(["Cargo.lock", "bpe-py/Cargo.lock"]);
  });

  it("treats source <venv>/bin/activate as done already", async () => {
    const calls: string[][] = [];
    const run: Runner = async (words) => {
      calls.push(words);
      return { code: 0, output: "", timedOut: false };
    };
    const results = await checkLesson(
      lesson(terminal("python3 -m venv .venv\nsource .venv/bin/activate")),
      [],
      options(run),
      await temp(),
    );
    expect(results).toMatchObject([{ ok: true }]);
    expect(calls).toEqual([["python3", "-m", "venv", "/unused-venv"]]);
  });

  it("runs python -m venv into the course's venv and then activates it", async () => {
    const venv = join(await temp(), ".venv");
    const calls: { words: string[]; env: NodeJS.ProcessEnv }[] = [];
    const run: Runner = async (words, _cwd, env) => {
      calls.push({ words, env });
      if (words[2] === "venv")
        await mkdir(join(venv, "bin"), { recursive: true });
      return { code: 0, output: "", timedOut: false };
    };
    const results = await checkLesson(
      lesson(terminal("python3 -m venv .venv\npip install maturin==1.16.0")),
      [],
      { ...options(run), venv },
      await temp(),
    );
    expect(results).toMatchObject([{ ok: true }]);
    expect(calls[0].words).toEqual(["python3", "-m", "venv", venv]);
    expect(calls[0].env.VIRTUAL_ENV).toBeUndefined();
    expect(calls[1].env.VIRTUAL_ENV).toBe(venv);
    expect(calls[1].env.PATH?.startsWith(join(venv, "bin"))).toBe(true);
  });

  it("copies a known download from the repo instead of fetching it", async () => {
    const web = await temp();
    await mkdir(join(web, "data/rust"), { recursive: true });
    await writeFile(join(web, "data/rust/corpus.txt"), "the cat sat\n");
    const never: Runner = async () => {
      throw new Error("curl must not run");
    };
    const work = await temp();
    const results = await checkLesson(
      lesson(
        `${cargoToml}\n\n${terminal(`cd bpe\ncurl -L -o corpus.txt ${CORPUS_URL}`)}`,
      ),
      [],
      { ...options(never), webRoot: web },
      work,
    );
    expect(results).toMatchObject([{ ok: true }]);
    expect(readFileSync(join(work, "bpe/corpus.txt"), "utf8")).toBe(
      "the cat sat\n",
    );
    // Later lessons get the file next to Cargo.toml, so it must land there.
    const [outside] = await checkLesson(
      lesson(terminal(`curl -L -o corpus.txt ${CORPUS_URL}`)),
      [],
      { ...options(never), webRoot: web },
      await temp(),
    );
    expect(outside.detail).toContain("run it in the project folder");
  });

  it("gives a later lesson an earlier lesson's download", async () => {
    const web = await temp();
    await mkdir(join(web, "data/rust"), { recursive: true });
    await writeFile(join(web, "data/rust/corpus.txt"), "five novels\n");
    const earlier = {
      ...lesson(
        `${cargoToml}\n\n${terminal(`curl -L -o corpus.txt ${CORPUS_URL}`)}`,
      ),
      slug: "measure",
    };
    const later = {
      ...lesson(terminal("cargo run")),
      slug: "faster",
      order: 2,
    };
    let corpus = "";
    const run: Runner = async (_words, cwd) => {
      corpus = readFileSync(join(cwd, "corpus.txt"), "utf8");
      return { code: 0, output: "", timedOut: false };
    };
    const results = await checkLesson(
      later,
      [earlier, later],
      { ...options(run), webRoot: web },
      await temp(),
    );
    expect(results).toMatchObject([{ ok: true }]);
    expect(corpus).toBe("five novels\n");
  });

  it("fails on a timeout, a missing program and a spent budget", async () => {
    const slow: Runner = async () => ({
      code: 1,
      output: "",
      timedOut: true,
    });
    const missing: Runner = async () => {
      throw Object.assign(new Error("spawn cargo ENOENT"), { code: "ENOENT" });
    };
    const body = lesson(terminal("cargo --version"));
    expect(
      (await checkLesson(body, [], options(slow), await temp()))[0].detail,
    ).toBe("`cargo --version` ran too long");
    expect(
      (await checkLesson(body, [], options(missing), await temp()))[0].detail,
    ).toBe("`cargo --version`: cargo is not installed here");
    expect(
      (
        await checkLesson(
          body,
          [],
          { ...options(ok), deadline: Date.now() - 1 },
          await temp(),
        )
      )[0].detail,
    ).toContain("budget");
  });

  it("keeps the venv between lessons of one run, and starts a run without one", async () => {
    const course = join(await temp(), "rust");
    await mkdir(course);
    const workRoot = await temp();
    const venv = join(workRoot, "rust", ".venv");
    await mkdir(join(venv, "bin"), { recursive: true });
    const front = (order: number) => `---\nstage: 7\norder: ${order}\n---\n\n`;
    await writeFile(
      join(course, "a.mdx"),
      `${front(1)}${terminal("python3 -m venv .venv")}`,
    );
    await writeFile(
      join(course, "b.mdx"),
      `${front(2)}${terminal("maturin develop")}`,
    );
    const active: (string | undefined)[] = [];
    const run: Runner = async (words, _cwd, env) => {
      active.push(env.VIRTUAL_ENV);
      if (words[2] === "venv")
        await mkdir(join(venv, "bin"), { recursive: true });
      return { code: 0, output: "", timedOut: false };
    };
    const report = await checkProjects(
      [join(course, "a.mdx"), join(course, "b.mdx")],
      { courseDir: course, base: course, targetDir: "/unused", run, workRoot },
    );
    expect(report.results).toMatchObject([{ ok: true }, { ok: true }]);
    expect(active).toEqual([undefined, venv]);
  });

  it("won't run --only on a lesson that needs an earlier lesson's venv", async () => {
    const course = join(await temp(), "rust");
    await mkdir(course);
    const front = (order: number) => `---\nstage: 7\norder: ${order}\n---\n\n`;
    await writeFile(
      join(course, "a.mdx"),
      `${front(1)}${terminal("python3 -m venv .venv")}`,
    );
    await writeFile(
      join(course, "b.mdx"),
      `${front(2)}${terminal("maturin develop")}`,
    );
    const paths = [join(course, "a.mdx"), join(course, "b.mdx")];
    const common = {
      courseDir: course,
      base: course,
      targetDir: "/unused",
      run: ok,
    };
    const report = await checkProjects(paths, {
      ...common,
      only: "b",
      workRoot: await temp(),
    });
    expect(report.results).toMatchObject([
      { ok: false, detail: expect.stringContaining("not run with --only") },
    ]);
    const first = await checkProjects(paths, {
      ...common,
      only: "a",
      workRoot: await temp(),
    });
    expect(first.results).toMatchObject([{ ok: true }]);
  });

  it("doesn't run a lesson that builds on one that doesn't parse", async () => {
    const course = join(await temp(), "rust");
    await mkdir(course);
    const front = (order: number) => `---\nstage: 5\norder: ${order}\n---\n\n`;
    await writeFile(
      join(course, "a.mdx"),
      `${front(1)}${terminal("cargo run", ' exit="0"')}`,
    );
    await writeFile(
      join(course, "b.mdx"),
      `${front(2)}${terminal("cargo --version")}`,
    );
    const report = await checkProjects(
      [join(course, "a.mdx"), join(course, "b.mdx")],
      {
        courseDir: course,
        base: course,
        targetDir: "/unused",
        run: ok,
        workRoot: await temp(),
      },
    );
    expect(report.problems).toHaveLength(1);
    expect(report.results).toMatchObject([
      {
        file: "b.mdx",
        ok: false,
        detail:
          "not run: it builds on a.mdx, which has problems (listed below)",
      },
    ]);
  });
});
