import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  codeText,
  takeFirstCode,
} from "@/components/learn/practice/code-children";
import { Compare } from "@/components/learn/practice/compare";
import {
  decodeExplain,
  encodeExplain,
} from "@/components/learn/practice/explain-answer";
import { inlineCode } from "@/components/learn/practice/inline-code";
import { LessonTools } from "@/components/learn/practice/lesson-tools";
import {
  checkAnswer,
  freshRound,
  roundFromStored,
} from "@/components/learn/practice/quiz-logic";
import { tutorPrompt } from "@/components/learn/practice/tutor-prompt";
import type { ItemProgress } from "@/components/resources/learning-db";

const html = (node: ReactNode) => renderToStaticMarkup(node);

describe("inlineCode", () => {
  it("leaves text without backticks alone", () => {
    expect(inlineCode("What happens when this runs?")).toBe(
      "What happens when this runs?",
    );
  });

  it("renders backtick spans as <code>", () => {
    expect(html(inlineCode("Why does `let total = 0;` fail?"))).toBe(
      "Why does <code>let total = 0;</code> fail?",
    );
    expect(html(inlineCode('`(1, "a")`, `(1, "b")`'))).toBe(
      "<code>(1, &quot;a&quot;)</code>, <code>(1, &quot;b&quot;)</code>",
    );
  });

  it("keeps an unmatched backtick as text", () => {
    expect(html(inlineCode("a `b` c `d"))).toBe("a <code>b</code> c `d");
  });
});

describe("quiz rounds", () => {
  const pick = (picked: number) => ({ ...freshRound, picked });

  it("is done on a right answer", () => {
    expect(checkAnswer(pick(1), 1, 3).phase).toBe("done");
  });

  it("gives one retry with three choices, then shows the answer", () => {
    const first = checkAnswer(pick(0), 1, 3);
    expect(first).toEqual({ phase: "retry", picked: 0, missed: [0] });
    const second = checkAnswer({ ...first, picked: 2 }, 1, 3);
    expect(second).toEqual({ phase: "done", picked: 2, missed: [0, 2] });
  });

  it("shows the answer after one miss with two choices", () => {
    expect(checkAnswer(pick(0), 1, 2).phase).toBe("done");
  });

  const stored = (over: Partial<ItemProgress>): ItemProgress => ({
    course: "learn/rust",
    item: "q",
    kind: "quiz",
    state: "wrong",
    attempts: 1,
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...over,
  });

  it("restores a stored answer", () => {
    expect(roundFromStored(undefined, 1, 3)).toBe(freshRound);
    expect(
      roundFromStored(stored({ state: "correct", answer: "1" }), 1, 3),
    ).toEqual({ phase: "done", picked: 1, missed: [] });
    expect(roundFromStored(stored({ answer: "0" }), 1, 3).phase).toBe("retry");
    expect(
      roundFromStored(stored({ answer: "0", revealed: true }), 1, 3).phase,
    ).toBe("done");
  });

  it("ignores a stored answer that is not a choice", () => {
    expect(roundFromStored(stored({ answer: "7" }), 1, 3)).toBe(freshRound);
    expect(roundFromStored(stored({ answer: "x" }), 1, 3)).toBe(freshRound);
  });
});

describe("explain answers", () => {
  it("round-trips text and ticks", () => {
    const answer = { text: "It finds the slot", checked: [0, 2] };
    expect(decodeExplain(encodeExplain(answer))).toEqual(answer);
  });

  it("reads plain text and nothing", () => {
    expect(decodeExplain("just text")).toEqual({
      text: "just text",
      checked: [],
    });
    expect(decodeExplain(undefined)).toEqual({ text: "", checked: [] });
    expect(decodeExplain("42")).toEqual({ text: "42", checked: [] });
  });
});

describe("tutorPrompt", () => {
  const prompt = tutorPrompt("# Count each word\n\nBody.\n", {
    title: "Count each word",
    rustVersion: "1.100",
  });

  it("asks for tutoring, not solutions", () => {
    expect(prompt).toMatch(/tutor, not to do the work/);
    expect(prompt).toMatch(/one hint at a time/);
    expect(prompt).toMatch(/Never write the solution to an exercise/);
  });

  it("names the Rust version and carries the lesson", () => {
    expect(prompt).toContain("Rust 1.100, edition 2024");
    expect(prompt).toContain("Lesson: Count each word");
    expect(prompt).toContain("<lesson>\n# Count each word\n\nBody.\n</lesson>");
  });
});

describe("LessonTools", () => {
  it("renders both copy buttons", () => {
    const out = html(
      <LessonTools markdown="# A" title="A" rustVersion="1.100" />,
    );
    expect(out).toContain("Copy as Markdown");
    expect(out).toContain("Copy tutor prompt");
  });
});

/** Shiki-shaped code: line spans with newline text between them. */
const fence = (lines: string[]) => (
  <pre className="shiki github-light">
    <code>
      {lines.flatMap((line, i) => [
        i > 0 ? "\n" : null,
        <span key={line} className="line">
          {line}
        </span>,
      ])}
    </code>
  </pre>
);

describe("lesson code children", () => {
  it("takes the first fence and keeps the prose in order", () => {
    const { code, rest } = takeFirstCode([
      fence(["fn main() {", "}"]),
      <p key="a">It does not compile.</p>,
    ]);
    expect(code && codeText(code)).toBe("fn main() {\n}");
    expect(rest).toHaveLength(1);
    expect(isValidElement(rest[0]) && rest[0].type).toBe("p");
  });

  it("Compare needs exactly two fences", () => {
    expect(() =>
      Compare({ children: [fence(["print(1)"]), fence(["fn main() {}"])] }),
    ).not.toThrow();
    expect(() => Compare({ children: fence(["print(1)"]) })).toThrow(
      /exactly two code fences/,
    );
  });
});
