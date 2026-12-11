/**
 * Reads a learner's stored items against the course outline. Pure, so the
 * course home, the sidebar and tests agree on what "done" and "next" mean.
 */
import {
  type ItemProgress,
  lessonItemId,
} from "@/components/resources/learning-db";
import type { OutlineLesson, OutlineStage } from "./catalog";
import type { MarkerState } from "./status-marker";

export type Items = Record<string, ItemProgress>;
export type LessonState = "todo" | "started" | "done";

export function lessonState(items: Items, slug: string): LessonState {
  const record = items[lessonItemId(slug)];
  if (!record) return "todo";
  return record.state === "done" ? "done" : "started";
}

/** A stage's marker: planned, untouched, part done (`share`), or done. */
export function stageProgress(
  items: Items,
  stage: OutlineStage,
): { state: MarkerState; share: number; done: number } {
  if (stage.planned) return { state: "planned", share: 0, done: 0 };
  const states = stage.lessons.map((l) => lessonState(items, l.slug));
  const done = states.filter((s) => s === "done").length;
  const total = stage.lessons.length;
  const state =
    done === total
      ? "done"
      : states.some((s) => s !== "todo")
        ? "started"
        : "todo";
  return { state, share: done / total, done };
}

export type NextStep = {
  /**
   * start: nothing stored yet. continue: an unfinished lesson exists.
   * caught-up: every written lesson done, more planned. finished: all done.
   */
  kind: "start" | "continue" | "caught-up" | "finished";
  lesson: OutlineLesson;
  stage: OutlineStage;
};

/**
 * Where the Start/Continue button goes: the last lesson opened if it isn't
 * done, else the first unfinished one in course order. When everything
 * written is done, the first lesson of the last stage, to review.
 */
export function nextStep(
  outline: OutlineStage[],
  items: Items,
): NextStep | null {
  const all = outline.flatMap((stage) =>
    stage.lessons.map((lesson) => ({ lesson, stage })),
  );
  if (all.length === 0) return null;

  const states = all.map(({ lesson }) => lessonState(items, lesson.slug));
  if (states.every((s) => s === "todo")) return { kind: "start", ...all[0] };

  const open = all.filter((_, i) => states[i] !== "done");
  if (open.length > 0) {
    const opened = (e: (typeof all)[number]) =>
      items[lessonItemId(e.lesson.slug)]?.updatedAt ?? "";
    const last = open.reduce((best, e) =>
      opened(e) > opened(best) ? e : best,
    );
    // Ties (nothing opened yet) keep the first, so this falls back to order.
    return { kind: "continue", ...last };
  }

  const review = all[all.length - 1].stage;
  const morePlanned = outline.some((s) => s.planned && !s.optional);
  return {
    kind: morePlanned ? "caught-up" : "finished",
    lesson: review.lessons[0],
    stage: review,
  };
}
