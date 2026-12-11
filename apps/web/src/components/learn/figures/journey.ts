/**
 * The tokenizer's journey: what the learner's program makes at each step,
 * tied to the lessons that build it. Pure, so the server frame, the
 * hydrated colours and tests agree.
 */
import type { OutlineStage } from "../catalog";
import { type Items, lessonState } from "../progress";
import type { MarkerState } from "../status-marker";
import {
  countWords,
  rustTuple,
  SENTENCE,
  topWords,
  trainBpe,
  wordIds,
  words,
} from "./model";

export type Segment = {
  id: string;
  label: string;
  /** What the step makes from the course sentence. */
  sample: string;
  stage: number;
  /** Lessons that build it; empty for the input text. */
  lessons: string[];
  planned: boolean;
};

const [topWord, topCount] = [...countWords(SENTENCE)].sort(
  (a, b) => b[1] - a[1],
)[0];
const firstMerge = trainBpe(SENTENCE, 1).merges[0];

/** Stage 1 steps name their lessons; later stages use the whole stage. */
const STEPS: {
  id: string;
  label: string;
  sample: string;
  stage: number;
  lessons?: string[];
}[] = [
  {
    id: "text",
    label: "text",
    sample: `"${words(SENTENCE).slice(0, 2).join(" ")}…"`,
    stage: 1,
    lessons: [],
  },
  {
    id: "words",
    label: "words",
    sample: words(SENTENCE).slice(0, 3).join(" · "),
    stage: 1,
    lessons: ["first-run"],
  },
  {
    id: "counts",
    label: "counts",
    sample: `${topWord}: ${topCount}`,
    stage: 1,
    lessons: ["count-words"],
  },
  {
    id: "top",
    label: "top 5",
    sample: rustTuple(topWords(SENTENCE, 1)[0]),
    stage: 1,
    lessons: ["sort-counts", "first-function"],
  },
  {
    id: "ids",
    label: "token ids",
    sample: `[${[...wordIds(SENTENCE).values()].slice(0, 3).join(", ")}, …]`,
    stage: 2,
  },
  {
    id: "merges",
    label: "merged pairs",
    sample: `${firstMerge.join("+")} → ${firstMerge.join("")}`,
    stage: 3,
  },
  { id: "tokenizer", label: "Tokenizer", sample: "encode()", stage: 4 },
  { id: "python", label: "Python package", sample: "pip install", stage: 7 },
];

/** Throws on a lesson slug or stage the outline doesn't have, so a rename fails the build. */
export function journeySegments(outline: OutlineStage[]): Segment[] {
  return STEPS.map((step) => {
    const stage = outline.find((s) => s.n === step.stage);
    if (!stage) throw new Error(`Journey: no stage ${step.stage}.`);
    const slugs = stage.lessons.map((l) => l.slug);
    for (const slug of step.lessons ?? []) {
      if (!slugs.includes(slug)) {
        throw new Error(`Journey: stage ${stage.n} has no lesson "${slug}".`);
      }
    }
    return {
      id: step.id,
      label: step.label,
      sample: step.sample,
      stage: step.stage,
      lessons: step.lessons ?? slugs,
      planned: stage.planned,
    };
  });
}

export type SegmentState = MarkerState | "origin";

/**
 * Each step's marker, and the first unfinished one once anything is
 * started. With no items (the server frame) nothing is current.
 */
export function journeyStates(segments: Segment[], items: Items) {
  const states: SegmentState[] = segments.map((s) => {
    if (s.planned) return "planned";
    if (s.lessons.length === 0) return "origin";
    const ls = s.lessons.map((slug) => lessonState(items, slug));
    if (ls.every((l) => l === "done")) return "done";
    return ls.some((l) => l !== "todo") ? "started" : "todo";
  });
  const begun = states.some((s) => s === "started" || s === "done");
  const current = begun
    ? states.findIndex((s) => s === "todo" || s === "started")
    : -1;
  return { states, current };
}
