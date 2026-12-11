/**
 * The tokenizer's journey: what the learner's program makes at each step,
 * tied to the lessons that build it. Pure, so the server frame, the
 * hydrated colours and tests agree.
 */
import type { OutlineStage } from "../catalog";
import { type Items, lessonState } from "../progress";
import type { MarkerState } from "../status-marker";

export type Segment = {
  id: string;
  label: string;
  stage: number;
  /** Lessons that build it; empty for the input text. */
  lessons: string[];
  planned: boolean;
};

/**
 * Stage 1 steps name their lessons; later stages use the whole stage.
 * Stages 5 and 6 change how the tokenizer is kept and how fast it runs,
 * not what it makes, so they have no step.
 */
const STEPS: {
  id: string;
  label: string;
  stage: number;
  lessons?: string[];
}[] = [
  { id: "text", label: "text", stage: 1, lessons: [] },
  { id: "words", label: "words", stage: 1, lessons: ["first-run"] },
  { id: "counts", label: "counts", stage: 1, lessons: ["count-words"] },
  {
    id: "top",
    label: "top 5",
    stage: 1,
    lessons: ["sort-counts", "first-function"],
  },
  { id: "ids", label: "token ids", stage: 2 },
  { id: "merges", label: "merged pairs", stage: 3 },
  { id: "tokenizer", label: "Tokenizer", stage: 4 },
  { id: "python", label: "Python package", stage: 7 },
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
