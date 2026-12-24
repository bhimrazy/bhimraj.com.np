import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIGURES } from "@/components/learn/figures/captions";
import { lessonMarkdown } from "@/components/learn/lesson-markdown";

const lesson = `import { Something } from "./x";

## Counting

Some **prose** with \`code\`.

<Warmup>

<Quiz id="w-q" question="Why does it fail?" choices={["Needs mut", "No += in Rust"]} answer={0}>

QUIZ-EXPLANATION-SECRET

</Quiz>

</Warmup>

<Playground id="p1">

\`\`\`rust
fn main() { println!("hi"); }
\`\`\`

</Playground>

<Predict id="pr" question="What happens?" choices={["It prints", "It fails"]} answer={1} expect="E0308">

\`\`\`rust
fn main() { let x: i32 = "a"; }
\`\`\`

PREDICT-EXPLANATION-SECRET

</Predict>

<Explain id="ex" prompt="Say it in your words." points={["a", "b"]}>

MODEL-ANSWER-SECRET

</Explain>

<Exercise id="e1" ai="ask" check="tests">

\`\`\`rust starter
fn add(a: i32, b: i32) -> i32 { 0 }
\`\`\`

\`\`\`rust tests
#[test]
fn adds_two_numbers() { assert_eq!(add(1, 2), 3); }
\`\`\`

\`\`\`rust solution
fn add(a: i32, b: i32) -> i32 { a + b /* SOLUTION-SECRET */ }
\`\`\`

<Hint title="Where to look">
Look at the return.
</Hint>

<Hint title="What to use">

Use \`+\`.

</Hint>

<Hint title="Nearly the code">

\`\`\`rust ignore
a + ...
\`\`\`

</Hint>
</Exercise>

<Exercise id="e2" check="stdout">

\`\`\`rust starter
fn main() {}
\`\`\`

\`\`\`text expected
3 words
\`\`\`

\`\`\`rust solution
fn main() { println!("3 words"); }
\`\`\`

</Exercise>

The end.
`;

const md = lessonMarkdown(lesson, {
  title: "Count words",
  summary: "One sentence.",
});

describe("lessonMarkdown", () => {
  it("starts with the title and summary and keeps prose as written", () => {
    expect(md.startsWith("# Count words\n\nOne sentence.\n\n")).toBe(true);
    expect(md).toContain("## Counting\n\nSome **prose** with `code`.");
    expect(md.trimEnd().endsWith("The end.")).toBe(true);
    expect(md).not.toContain("import {");
  });

  it("gives nothing away", () => {
    for (const secret of [
      "QUIZ-EXPLANATION-SECRET",
      "PREDICT-EXPLANATION-SECRET",
      "MODEL-ANSWER-SECRET",
      "SOLUTION-SECRET",
      "assert_eq!",
    ]) {
      expect(md).not.toContain(secret);
    }
  });

  it("turns questions into plain questions with their choices", () => {
    expect(md).toContain(
      "**Question:** Why does it fail?\n\n- Needs mut\n- No += in Rust",
    );
    expect(md).toContain("**Predict:** What happens?");
    expect(md).toContain('fn main() { let x: i32 = "a"; }');
    expect(md).toContain("**Explain:** Say it in your words.");
  });

  it("keeps playground code, starters, checks, expected output and two hints", () => {
    expect(md).toContain('```rust\nfn main() { println!("hi"); }\n```');
    expect(md).toContain("```rust\nfn add(a: i32, b: i32) -> i32 { 0 }\n```");
    expect(md).not.toContain("rust starter");
    expect(md).toContain("- adds two numbers");
    expect(md).toContain("Expected output:\n\n```text\n3 words\n```");
    expect(md).toContain("**Hint 1: Where to look**\n\nLook at the return.");
    expect(md).toContain("**Hint 2: What to use**\n\nUse `+`.");
  });

  it("leaves out hint 3, which is nearly the code", () => {
    expect(md).not.toContain("Hint 3");
    expect(md).not.toContain("Nearly the code");
    expect(md).not.toContain("a + ...");
  });

  it("links to the site by absolute URL", () => {
    const out = lessonMarkdown(
      "See [BPE](/learn/rust/bpe-in-five-minutes), [docs](https://doc.rust-lang.org) and [top](#a).\n",
      { title: "T", summary: "S" },
    );
    expect(out).toContain(
      "[BPE](https://bhimraj.com.np/learn/rust/bpe-in-five-minutes)",
    );
    expect(out).toContain("[docs](https://doc.rust-lang.org)");
    expect(out).toContain("[top](#a)");
  });

  it("keeps a fold's name, so its text doesn't run on from the lesson", () => {
    const out = lessonMarkdown(
      "Before.\n\n<details>\n<summary>The numbers</summary>\n\nInside.\n\n</details>\n",
      { title: "T", summary: "S" },
    );
    expect(out).toContain("Before.\n\n**The numbers**\n\nInside.");
  });

  it("never leaves three blank lines in a row", () => {
    expect(md).not.toMatch(/\n{3,}/);
  });
});

describe("lessonMarkdown figures", () => {
  const figures = lessonMarkdown(
    `Here they are on the error you just saw:

<ErrorAnatomy />

One stage at a time:

<TokenizerJourney />

<TokenizeDemo />

<SortSteps text="a b a" keep={1} caption="Your own caption." />

<CheckFlow label="Checks" />

<MergeStepper />

<OwnerFigure step="replace" />
`,
    { title: "Figures", summary: "Text forms." },
  );

  it("gives each figure its label and caption", () => {
    expect(figures).toContain(
      "**Figure: Anatomy of a compiler error.** The first three parts",
    );
    expect(figures).toContain(
      "**Figure: Sort, reverse, truncate.** Your own caption.",
    );
    expect(figures).toContain("**Figure: Checks.** A test calls your function");
  });

  it("shows the error as text and the journey as one line", () => {
    expect(figures).toContain(
      "Here they are on the error you just saw:\n\n**Figure: Anatomy",
    );
    expect(figures).toMatch(
      /```text\nerror\[E0384\]: cannot assign twice[\s\S]+let mut total = 0;\n {2}\| {9}\+\+\+\n```/,
    );
    expect(figures).toContain(
      "text → words → counts → top 5 → token ids → merged pairs → Tokenizer → Python package",
    );
  });

  it("gives the merge stepper one line per merge, and the owner figure its caption", () => {
    expect(figures).toContain("- Merge 2. Words: t h e ×3 · c at ×1 · s at ×2");
    expect(figures).toContain('Winner: s at (2) → 259 "sat".');
    expect(figures).toContain(
      "**Figure: What happens to the old Vec.** In Python, before keeps the old list alive.",
    );
  });

  it("gives the tokenize demo its ids", () => {
    expect(figures).toMatch(
      /"the cat sat on the mat" becomes the ids \[258, 32, 99, 256, [\d, ]+\]\. Starts from bytes/,
    );
  });

  it("leaves no figure out of the real lessons", () => {
    const dir = join(__dirname, "../src/content/courses/rust");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
      const source = readFileSync(join(dir, file), "utf8");
      const body = source.replace(/^---[\s\S]*?---\n/, "");
      const md = lessonMarkdown(body, { title: file, summary: "" });
      const used = source.match(/^<[A-Z][A-Za-z]+(?= |\/|>)/gm) ?? [];
      for (const tag of used) {
        const name = tag.slice(1);
        if (name in FIGURES) {
          expect(md, `${file}: ${name}`).toContain(
            `**Figure: ${FIGURES[name as keyof typeof FIGURES].label}.**`,
          );
        }
      }
    }
  });
});
