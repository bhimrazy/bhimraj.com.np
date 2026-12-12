import { readFileSync } from "node:fs";
import type { Code, Root } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import {
  type ExerciseItem,
  itemManifest,
  LessonCodeError,
  parseLessonCode,
} from "@/components/learn/lesson-code";
import { remarkLessonCode } from "@/components/learn/remark-lesson-code";

const lesson = readFileSync(
  new URL("./fixtures/learn/courses/demo/count-words.mdx", import.meta.url),
  "utf8",
);

const problemsOf = (source: string) => {
  try {
    parseLessonCode(source);
  } catch (error) {
    if (error instanceof LessonCodeError) return error.problems;
    throw error;
  }
  return [];
};

const fence = (meta: string, code = "fn main() {}") =>
  `\`\`\`${meta}\n${code}\n\`\`\``;
const HINTS = ["a", "b", "c"]
  .map((t) => `<Hint title="${t}">x</Hint>`)
  .join("\n\n");

describe("parseLessonCode", () => {
  const { prose, items } = parseLessonCode(lesson);

  it("finds prose blocks with their mode and file line", () => {
    expect(prose.map((b) => [b.mode, b.errorCode, b.line])).toEqual([
      ["run", undefined, 15],
      ["compile_fail", "E0384", 24],
      ["ignore", undefined, 34],
      // The fence inside <Hint> is prose, not an exercise role.
      ["ignore", undefined, 92],
    ]);
    expect(prose[0].code).toContain('println!("{words} words");');
  });

  it("reads every item in order", () => {
    expect(items.map((i) => [i.kind, "id" in i ? i.id : undefined])).toEqual([
      ["playground", "demo-hello"],
      ["playground", undefined],
      ["exercise", "demo-total"],
      ["exercise", "demo-count-fn"],
      ["predict", "demo-predict"],
      ["quiz", "demo-quiz"],
      ["quiz", "w-demo-quiz"],
      ["explain", "demo-explain"],
    ]);
    expect(items[1]).toMatchObject({ expect: "E0382" });
  });

  it("reads an exercise's fences and hints", () => {
    const stdout = items[2] as ExerciseItem;
    expect(stdout).toMatchObject({
      check: "stdout",
      ai: "ask",
      expected: "Total words: 6",
      hints: ["Where to look", "What to use", "Nearly the code"],
    });
    expect(stdout.tests).toBeUndefined();
    expect(stdout.starter).toMatch(/^fn main\(\) \{\n {4}let text/);

    const tests = items[3] as ExerciseItem;
    expect(tests).toMatchObject({
      check: "tests",
      ai: "no-ai",
      testNames: ["counts_three_words", "empty_text_has_no_words"],
      hints: ["Where to look", "What to use", "Nearly the code"],
    });
    expect(tests.solution).toContain("split_whitespace().count()");
  });

  it("builds the manifest from items that keep progress", () => {
    expect(itemManifest(items)).toEqual([
      { id: "demo-total", kind: "exercise" },
      { id: "demo-count-fn", kind: "exercise" },
      { id: "demo-predict", kind: "predict" },
      { id: "demo-quiz", kind: "quiz" },
      { id: "w-demo-quiz", kind: "quiz" },
      { id: "demo-explain", kind: "explain" },
    ]);
  });
});

describe("parseLessonCode errors", () => {
  it("rejects unknown meta words and the rustdoc comma form", () => {
    expect(problemsOf(fence("rust compile_fial=E0382"))).toEqual([
      expect.stringContaining(
        'unknown or repeated fence meta "compile_fial=E0382"',
      ),
    ]);
    expect(problemsOf(fence("rust compile_fail=0382"))).toHaveLength(1);
    expect(problemsOf(fence("rust,ignore"))).toEqual([
      expect.stringContaining("has a comma"),
    ]);
    // Shiki's own meta is allowed.
    expect(problemsOf(fence('rust title="main.rs" {1}'))).toEqual([]);
  });

  it("requires ids, and unique ones", () => {
    expect(problemsOf('<Quiz question="?" />')).toEqual([
      "line 1: <Quiz> needs an id.",
    ]);
    expect(
      problemsOf('<Quiz id="a" />\n\n<Explain id="a" />\n\n<Quiz id={x} />'),
    ).toEqual([
      'line 3: id "a" is already used on line 1.',
      'line 5: <Quiz id> must be a plain string, like id="…".',
      "line 5: <Quiz> needs an id.",
    ]);
  });

  it("checks exercise fences against check=", () => {
    const exercise = (attrs: string, ...fences: string[]) =>
      problemsOf(
        `<Exercise ${attrs}>\n\n${fences.join("\n\n")}\n\n${HINTS}\n\n</Exercise>`,
      );

    expect(
      exercise(
        'id="e" check="tests"',
        fence("rust starter"),
        fence("rust solution"),
      ),
    ).toEqual(['line 1: <Exercise id="e" check="tests"> has no tests fence.']);
    expect(
      exercise(
        'id="e" check="stdout"',
        fence("rust starter"),
        fence("rust tests", "#[test]\nfn t() {}"),
        fence("rust solution"),
      ),
    ).toEqual([
      'line 1: <Exercise id="e" check="stdout"> has no expected fence.',
      'line 1: <Exercise id="e" check="stdout"> can\'t have a tests fence.',
    ]);
    expect(
      exercise(
        'id="e" check="stdout" ai="maybe"',
        fence("rust starter"),
        fence("rust starter"),
        fence("rust expected", "x"),
        fence("rust"),
      ),
    ).toEqual([
      'line 1: <Exercise id="e"> ai="maybe" must be one of no-ai, ask, use, review.',
      'line 7: <Exercise id="e"> has two starter fences.',
      'line 11: <Exercise id="e"> expected fence must be ```text expected.',
      'line 15: <Exercise id="e"> fence needs a role: starter, tests, expected or solution.',
      'line 1: <Exercise id="e"> has no solution fence.',
      'line 1: <Exercise id="e" check="stdout"> has no expected fence.',
    ]);
    expect(
      exercise(
        'id="e" check="tests"',
        fence("rust starter"),
        fence("rust tests", "fn not_a_test() {}"),
        fence("rust solution"),
      ),
    ).toEqual(['line 1: <Exercise id="e"> tests fence has no #[test] fn.']);
    expect(exercise('id="e"', fence("rust starter"))).toContain(
      'line 1: <Exercise id="e"> needs check="tests" or check="stdout".',
    );
  });

  it("checks Playground and Predict fences", () => {
    expect(problemsOf("<Playground>\n\n</Playground>")).toEqual([
      "line 1: <Playground> needs exactly one plain ```rust fence.",
    ]);
    expect(
      problemsOf(
        `<Playground expect="oops">\n\n${fence("rust")}\n\n</Playground>`,
      ),
    ).toEqual([
      'line 1: <Playground expect="oops"> must be an error code like E0384, or "panic".',
    ]);
    expect(
      problemsOf(
        `<Predict id="p" expect="panic">\n\n${fence("rust")}\n\n</Predict>`,
      ),
    ).toEqual([]);
    expect(
      problemsOf(`<Predict id="p">\n\n${fence("rust starter")}\n\n</Predict>`),
    ).toEqual(["line 1: <Predict> needs exactly one plain ```rust fence."]);
    expect(
      problemsOf(
        `<Exercise id="e" check="stdout">\n\n<Playground>\n\n${fence("rust")}\n\n</Playground>\n\n</Exercise>`,
      ),
    ).toContain("line 3: <Playground> can't be inside <Exercise>.");
  });

  it("rejects rs fences and items written inline", () => {
    expect(problemsOf(fence("rs"))).toEqual([
      "line 1: write ```rust, not ```rs, so the block is checked.",
    ]);
    expect(
      problemsOf('Text <Quiz id="q" /> and\n<Explain id="e" /> more'),
    ).toEqual([
      "line 1: put <Quiz> on its own lines, with a blank line before and after.",
      "line 2: put <Explain> on its own lines, with a blank line before and after.",
    ]);
  });

  it("wants three titled hints and one role word per fence", () => {
    const body = [
      fence("rust starter"),
      fence("text expected", "x"),
      fence("rust solution"),
    ].join("\n\n");
    expect(
      problemsOf(
        `<Exercise id="e" check="stdout">\n\n${body}\n\n<Hint>x</Hint>\n\n</Exercise>`,
      ),
    ).toEqual([
      'line 1: <Exercise id="e"> has a <Hint> with no title.',
      'line 1: <Exercise id="e"> needs 3 <Hint>s, found 1.',
    ]);
    expect(
      problemsOf(
        `<Exercise id="e" check="stdout">\n\n${fence("rust solution extra")}\n\n</Exercise>`,
      ),
    ).toContain(
      'line 3: <Exercise id="e"> fence takes one role word (a starter may add compile_fail=EXXXX), got "solution extra".',
    );
  });

  it("lets a starter say it is meant not to compile", () => {
    const { items } = parseLessonCode(
      `<Exercise id="e" check="tests">\n\n${fence("rust starter compile_fail=E0425")}\n\n${fence("rust tests", "#[test]\nfn t() {}")}\n\n${fence("rust solution")}\n\n${HINTS}\n\n</Exercise>`,
    );
    expect(items[0]).toMatchObject({ starterCompileFail: "E0425" });
  });

  it("reads fresh on Playground, Predict and Exercise", () => {
    const { items } = parseLessonCode(
      `<Playground fresh>\n\n${fence("rust")}\n\n</Playground>\n\n<Predict id="p" fresh={true}>\n\n${fence("rust")}\n\n</Predict>\n\n<Playground fresh={false}>\n\n${fence("rust")}\n\n</Playground>\n\n<Exercise id="e" check="stdout" fresh>\n\n${fence("rust starter")}\n\n${fence("text expected", "x")}\n\n${fence("rust solution")}\n\n${HINTS}\n\n</Exercise>`,
    );
    expect(items.map((i) => "fresh" in i && i.fresh)).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(
      problemsOf(
        `<Playground fresh="yes">\n\n${fence("rust")}\n\n</Playground>`,
      ),
    ).toEqual([
      "line 1: <Playground fresh> is a flag: write fresh on its own.",
    ]);
  });

  it("keeps file line numbers when there is frontmatter", () => {
    expect(problemsOf(`---\ntitle: x\n---\n\n${fence("rust nope")}`)).toEqual([
      expect.stringMatching(/^line 5: /),
    ]);
  });
});

describe("remarkLessonCode", () => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkLessonCode);
  const run = (source: string) =>
    processor.runSync(processor.parse(source)) as Root;

  const attributes = (tree: Root, name: string) => {
    const node = tree.children.find(
      (n) => n.type === "mdxJsxFlowElement" && n.name === name,
    );
    if (node?.type !== "mdxJsxFlowElement") throw new Error(`no <${name}>`);
    const attrs = Object.fromEntries(
      node.attributes.flatMap((a) =>
        a.type === "mdxJsxAttribute" ? [[a.name, a.value]] : [],
      ),
    );
    const fences = node.children.filter((c): c is Code => c.type === "code");
    return { attrs, fences, children: node.children };
  };

  it("moves an exercise's hidden fences onto props and keeps the starter", () => {
    const tree = run(lesson);
    const exercises = tree.children.filter(
      (n) => n.type === "mdxJsxFlowElement" && n.name === "Exercise",
    );
    expect(exercises).toHaveLength(2);

    const { attrs, fences, children } = attributes(tree, "Exercise");
    expect(attrs).toMatchObject({
      id: "demo-total",
      check: "stdout",
      expected: "Total words: 6",
    });
    expect(attrs.starter).toContain('let text = "the cat sat on the mat";');
    expect(attrs.solution).toContain("split_whitespace().count()");
    expect(attrs.tests).toBeUndefined();
    expect(fences.map((f) => f.meta)).toEqual(["starter"]);
    expect(fences[0].value).toBe(attrs.starter);
    // Hints stay as children (the first one inside a paragraph).
    expect(children.map((c) => c.type)).toEqual([
      "code",
      "paragraph",
      "mdxJsxFlowElement",
    ]);
  });

  it("adds tests for a tests exercise", () => {
    const tree = run(
      `<Exercise id="e" check="tests">\n\n${fence("rust starter", "fn f() {}")}\n\n${fence("rust tests", "#[test]\nfn t() { f(); }")}\n\n${fence("rust solution", "fn f() { }")}\n\n${HINTS}\n\n</Exercise>`,
    );
    const { attrs, fences } = attributes(tree, "Exercise");
    expect(attrs).toMatchObject({
      starter: "fn f() {}",
      tests: "#[test]\nfn t() { f(); }",
      solution: "fn f() { }",
    });
    expect(fences).toHaveLength(1);
  });

  it("passes a starter's expected compile error as a prop", () => {
    const tree = run(
      `<Exercise id="e" check="tests">\n\n${fence("rust starter compile_fail=E0425")}\n\n${fence("rust tests", "#[test]\nfn t() {}")}\n\n${fence("rust solution")}\n\n${HINTS}\n\n</Exercise>`,
    );
    expect(attributes(tree, "Exercise").attrs.starterCompileFail).toBe("E0425");
  });

  it("copies Playground and Predict code to a code prop and keeps the fence", () => {
    const tree = run(
      `<Playground>\n\n${fence("rust {2}", "fn main() {\n}")}\n\n</Playground>\n\n<Predict id="p">\n\n${fence("rust")}\n\n</Predict>`,
    );
    const playground = attributes(tree, "Playground");
    expect(playground.attrs.code).toBe("fn main() {\n}");
    expect(playground.fences).toHaveLength(1);
    expect(attributes(tree, "Predict").attrs.code).toBe("fn main() {}");
  });

  it("reads expect on a Predict and quoted attributes with backticks", () => {
    const { items } = parseLessonCode(
      `<Predict id="p" question='Does \`x = 1\` compile?' choices={["Yes", "No"]} answer={1} expect="E0384">\n\n${fence("rust")}\n\nIt does not.\n\n</Predict>`,
    );
    expect(items).toEqual([
      {
        kind: "predict",
        id: "p",
        line: 1,
        expect: "E0384",
        code: "fn main() {}",
      },
    ]);
  });

  it("fails the build on an authoring problem", () => {
    expect(() => run("<Quiz />")).toThrow(LessonCodeError);
  });
});
