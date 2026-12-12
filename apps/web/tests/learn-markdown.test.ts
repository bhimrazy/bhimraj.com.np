import { describe, expect, it } from "vitest";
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

  it("never leaves three blank lines in a row", () => {
    expect(md).not.toMatch(/\n{3,}/);
  });
});
