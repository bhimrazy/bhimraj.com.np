import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildOutline, type LessonMeta } from "@/components/learn/catalog";
import { rustCourse } from "@/components/learn/courses";
import {
  E0384_OUTPUT,
  errorLocation,
  errorParts,
} from "@/components/learn/figures/error-parts";
import {
  journeySegments,
  journeyStates,
} from "@/components/learn/figures/journey";
import {
  CHECK_EXAMPLE,
  encodeBpe,
  mergeNarration,
  mergePair,
  mergeStepsText,
  rustVec,
  SENTENCE,
  slotNarration,
  slotSteps,
  sortColumns,
  tableText,
  tokenizeViews,
  topWords,
  trainBpe,
  trainSteps,
  VOTES,
} from "@/components/learn/figures/model";
import { parseLessonCode } from "@/components/learn/lesson-code";
import { assembleTestProgram } from "@/components/learn/runner/harness";
import { lessonItemId } from "@/components/resources/learning-db";

const dir = join(__dirname, "../src/content/courses/rust");
const lesson = (slug: string) =>
  parseLessonCode(readFileSync(join(dir, `${slug}.mdx`), "utf8"));
const outputs = JSON.parse(
  readFileSync(join(dir, "outputs.json"), "utf8"),
) as Record<string, { stdout: string; stderr: string }>;
const recorded = (code: string) =>
  outputs[createHash("sha256").update(code).digest("hex")];

describe("ErrorAnatomy", () => {
  it("shows exactly the recorded output of lesson 1's Predict", () => {
    const predict = lesson("first-run").items.find(
      (i) => "id" in i && i.id === "first-run-predict-total",
    );
    if (predict?.kind !== "predict") throw new Error("Predict not found");
    expect(recorded(predict.code)?.stderr).toBe(E0384_OUTPUT);
  });

  it("splits it into four parts that cover every line", () => {
    const parts = errorParts(E0384_OUTPUT);
    expect(parts.map((p) => p.n)).toEqual([1, 2, 3, 4]);
    expect(parts.flatMap((p) => p.lines).join("\n")).toBe(E0384_OUTPUT);
    expect(parts[1].lines).toEqual([" --> src/main.rs:6:9"]);
    expect(parts[3].lines[0]).toMatch(/^help:/);
    expect(errorLocation(E0384_OUTPUT)).toEqual({
      file: "src/main.rs",
      line: 6,
      column: 9,
    });
  });
});

describe("SlotStepper", () => {
  it("uses lesson 2's votes", () => {
    const votes = lesson("count-words").items.find(
      (i) => "id" in i && i.id === "count-words-votes",
    );
    if (votes?.kind !== "playground") throw new Error("Playground not found");
    expect(votes.code).toContain(`let votes = "${VOTES}";`);
  });

  it("makes a slot on first sight and adds one after", () => {
    const steps = slotSteps(VOTES);
    expect(steps.map((s) => [s.vote, s.isNew, s.before, s.after])).toEqual([
      ["yes", true, 0, 1],
      ["no", true, 0, 1],
      ["yes", false, 1, 2],
      ["yes", false, 2, 3],
      ["no", false, 1, 2],
      ["maybe", true, 0, 1],
    ]);
    expect(steps.at(-1)?.map).toEqual([
      ["yes", 3],
      ["no", 2],
      ["maybe", 1],
    ]);
  });

  it("ends on what the lesson's program prints", () => {
    const final = new Map(slotSteps(VOTES).at(-1)?.map);
    const printed = recordedStdout("count-words", "count-words-votes");
    expect(printed).toBe(`yes: ${final.get("yes")}\n${final.size} different\n`);
    expect(slotNarration(slotSteps(VOTES), null)).toContain(
      "yes 3, no 2, maybe 1",
    );
    expect(slotNarration(slotSteps(VOTES), 2)).toContain("holds 1");
  });
});

function recordedStdout(slug: string, id: string) {
  const item = lesson(slug).items.find((i) => "id" in i && i.id === id);
  if (item?.kind !== "playground") throw new Error(`${id} not found`);
  return recorded(item.code)?.stdout;
}

describe("SortSteps", () => {
  it("uses the sentence lesson 3 counts", () => {
    const ex = lesson("sort-counts").items.find(
      (i) => "id" in i && i.id === "sort-counts-top-five",
    );
    if (ex?.kind !== "exercise") throw new Error("Exercise not found");
    expect(ex.starter).toContain(`let text = "${SENTENCE}";`);
    // The last column is the exercise's expected output.
    const lines = sortColumns(SENTENCE, 5).truncated.map(
      ([n, w]) => `${n} ${w}`,
    );
    expect(lines.join("\n")).toBe(ex.expected);
  });

  it("keeps every tuple through sort and reverse", () => {
    const c = sortColumns(SENTENCE, 5);
    expect(c.vec).toHaveLength(8);
    expect(c.sorted[0]).toEqual([1, "and"]);
    expect(c.sorted.at(-1)).toEqual([3, "the"]);
    expect(c.reversed).toEqual([...c.sorted].reverse());
  });

  it("matches the vote example's recorded output", () => {
    const printed = recordedStdout("sort-counts", "sort-counts-votes");
    const votes = "yes no yes maybe yes no abstain";
    expect(printed).toBe(`${rustVec(sortColumns(votes, 3).truncated)}\n`);
  });
});

describe("CheckFlow", () => {
  const ex = lesson("first-function").items.find(
    (i) => "id" in i && i.id === "first-function-top-words",
  );
  if (ex?.kind !== "exercise" || !ex.tests) throw new Error("Exercise");

  it("is one of lesson 4's tests", () => {
    const { test, text, k } = CHECK_EXAMPLE;
    const expected = rustVec(topWords(text, k));
    expect(ex.tests).toContain(`fn ${test}()`);
    expect(ex.tests).toContain(
      `assert_eq!(top_words("${text}", ${k}), vec!${expected});`,
    );
  });

  it("shows the left and right the starter's check prints", () => {
    const run = recorded(assembleTestProgram(ex.starter, ex.tests ?? ""));
    const { test, text, k, starter } = CHECK_EXAMPLE;
    const block = run?.stdout.split(`---- __checks::${test} stdout ----`)[1];
    expect(block).toContain(`  left: ${starter}\n`);
    expect(block).toContain(` right: ${rustVec(topWords(text, k))}\n`);
  });

  it("agrees with the first test's expected top five", () => {
    expect(rustVec(topWords(SENTENCE, 5))).toBe(
      '[(3, "the"), (2, "sat"), (1, "too"), (1, "on"), (1, "mat")]',
    );
  });
});

// Expected values are bpe.py's output (rust-course/plan/spine/bpe.py.out).
describe("trainBpe matches the course's reference bpe.py", () => {
  const merges = trainBpe(SENTENCE, 4);

  it("learns at, th, the and sat from the lesson sentence", () => {
    expect(merges).toEqual([
      [97, 116],
      [116, 104],
      [257, 101],
      [115, 256],
    ]);
  });

  it("merges a pair seen once: the fifth merge is c + at", () => {
    expect(trainBpe(SENTENCE, 5)[4]).toEqual([99, 256]);
  });

  it("encodes with the merges in the order learned", () => {
    expect(encodeBpe("the cat", merges)).toEqual([258, 32, 99, 256]);
    expect(encodeBpe("that", merges)).toEqual([257, 256]);
    expect(encodeBpe("नमस्ते", merges)).toHaveLength(18);
    expect(encodeBpe(SENTENCE, merges)).toEqual([
      258, 32, 99, 256, 32, 259, 32, 111, 110, 32, 258, 32, 109, 256, 32, 97,
      110, 100, 32, 258, 32, 100, 111, 103, 32, 259, 32, 116, 111, 111,
    ]);
  });

  it("stops when no pairs are left", () => {
    const all = trainBpe(SENTENCE, 100);
    expect(all).toHaveLength(13);
    expect(encodeBpe(SENTENCE, all)).toEqual([
      258, 32, 260, 32, 259, 32, 261, 32, 258, 32, 262, 32, 264, 32, 258, 32,
      266, 32, 259, 32, 268,
    ]);
  });

  it("matches bpe.py's small cases", () => {
    expect(mergePair([97, 97, 97], [97, 97], 256)).toEqual([256, 97]);
    expect(trainBpe("a b a c", 3)).toEqual([]);
    expect(trainBpe("abab abab ab", 3)).toEqual([
      [97, 98],
      [256, 256],
    ]);
    expect(trainBpe("ab ba", 1)).toEqual([[97, 98]]);
  });
});

describe("MergeStepper", () => {
  const steps = trainSteps(SENTENCE, 4);
  const pairs = (k: number) =>
    steps[k].pairs.map((p) => `${p.left.text} ${p.right.text} ${p.n}`);

  it("shows lesson 3.5's table, with each word once", () => {
    expect(tableText(steps[0].table)).toBe(
      "t h e ×3 · c a t ×1 · s a t ×2 · o n ×1 · m a t ×1 · a n d ×1 · d o g ×1 · t o o ×1",
    );
    expect(tableText(steps[3].after)).toBe(
      "the ×3 · c at ×1 · sat ×2 · o n ×1 · m at ×1 · a n d ×1 · d o g ×1 · t o o ×1",
    );
  });

  it("counts pairs in first-seen order, weighted by each word's count", () => {
    expect(steps.map((s) => s.pairs.length)).toEqual([13, 12, 11, 10]);
    expect(pairs(0).slice(0, 5)).toEqual([
      "t h 3",
      "h e 3",
      "c a 1",
      "a t 4",
      "s a 2",
    ]);
    expect(pairs(1).slice(0, 4)).toEqual([
      "t h 3",
      "h e 3",
      "c at 1",
      "s at 2",
    ]);
  });

  it("picks the winners trainBpe learns, and names the tie at merge 2", () => {
    expect(steps.map((s) => s.merge)).toEqual(trainBpe(SENTENCE, 4));
    expect(steps.map((s) => `${s.token.id} ${s.token.text}`)).toEqual([
      "256 at",
      "257 th",
      "258 the",
      "259 sat",
    ]);
    expect(steps.map((s) => s.after)).toEqual([
      ...steps.slice(1).map((s) => s.table),
      steps[3].after,
    ]);
    expect(mergeNarration(steps[1])).toBe(
      'Merge 2: "t h" and "h e" both have 3. "t h" is seen first, so it wins and becomes token 257, "th".',
    );
    expect(mergeNarration(steps[0])).toBe(
      'Merge 1: "a t" has the highest count, 4, so it becomes token 256, "at".',
    );
  });

  it("has a text form with one line per merge", () => {
    const text = mergeStepsText(steps).split("\n");
    expect(text).toHaveLength(5);
    expect(text[2]).toMatch(
      /^- Merge 3\. .* Winner: th e \(3\) → 258 "the"\.$/,
    );
    expect(text[4]).toMatch(/^- After merge 4: the ×3/);
  });
});

describe("TokenizeDemo", () => {
  it("shows the demo sentence as the course's BPE encodes it", () => {
    const { bpe } = tokenizeViews("the cat sat on the mat");
    expect(bpe.pieces.map((p) => p.id)).toEqual([
      258, 32, 99, 256, 32, 259, 32, 111, 110, 32, 258, 32, 109, 256,
    ]);
    expect(bpe.pieces.map((p) => p.text).join("|")).toBe(
      "the| |c|at| |sat| |o|n| |the| |m|at",
    );
    expect(bpe.note.replaceAll("\u00a0", " ")).toContain(
      "a+t → at (256), t+h → th (257), th+e → the (258), s+at → sat (259)",
    );
  });

  it("gives whole words ids in first-seen order", () => {
    const { words } = tokenizeViews("the cat sat on the mat");
    expect(words.pieces.map((p) => p.id)).toEqual([0, 1, 2, 3, 0, 4]);
  });

  it("shows one byte of a multi-byte character as hex", () => {
    const { bpe } = tokenizeViews("न");
    expect(bpe.pieces.map((p) => p.text)).toEqual(["\\xe0", "\\xa4", "\\xa8"]);
  });
});

describe("TokenizerJourney", () => {
  const meta = (slug: string, order: number): LessonMeta => ({
    course: rustCourse.slug,
    slug,
    title: slug,
    stage: 1,
    order,
    summary: "",
    minutes: 10,
    status: "published",
    ai: "use",
    goals: [],
    optional: false,
  });
  const outline = buildOutline(
    rustCourse,
    ["first-run", "count-words", "sort-counts", "first-function"].map((s, i) =>
      meta(s, i + 1),
    ),
  );
  const segments = journeySegments(outline);
  const item = (state: "started" | "done") => ({
    state,
    updatedAt: "2026-12-12T00:00:00.000Z",
  });

  it("knows every stage 1 lesson and marks later stages planned", () => {
    expect(segments.map((s) => s.id)).toEqual([
      "text",
      "words",
      "counts",
      "top",
      "ids",
      "merges",
      "tokenizer",
      "python",
    ]);
    expect(segments.filter((s) => s.planned).map((s) => s.stage)).toEqual([
      2, 3, 4, 7,
    ]);
  });

  it("fails on a lesson the outline doesn't have", () => {
    const renamed = buildOutline(rustCourse, [meta("first-run", 1)]);
    expect(() => journeySegments(renamed)).toThrow(/count-words/);
  });

  it("is neutral with no progress", () => {
    const { states, current } = journeyStates(segments, {});
    expect(states.slice(0, 4)).toEqual(["origin", "todo", "todo", "todo"]);
    expect(current).toBe(-1);
  });

  it("fills in from progress and points at the next step", () => {
    const items = {
      [lessonItemId("first-run")]: item("done"),
      [lessonItemId("count-words")]: item("started"),
      [lessonItemId("sort-counts")]: item("done"),
    } as never;
    const { states, current } = journeyStates(segments, items);
    expect(states.slice(0, 5)).toEqual([
      "origin",
      "done",
      "started",
      "started",
      "planned",
    ]);
    expect(current).toBe(2);
  });
});
