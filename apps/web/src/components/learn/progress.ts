/**
 * Reads a learner's stored items against the course outline. Pure, so the
 * course home, the sidebar and tests agree on what "done" and "next" mean.
 */
import {
  type ItemProgress,
  lessonItemId,
} from "@/components/resources/learning-db";
import {
  type OutlineLesson,
  type OutlineStage,
  requiredLessons,
} from "./catalog";
import type { MarkerState } from "./status-marker";

export type Items = Record<string, ItemProgress>;
export type LessonState = "todo" | "started" | "done";

export function lessonState(items: Items, slug: string): LessonState {
  const record = items[lessonItemId(slug)];
  if (!record) return "todo";
  return record.state === "done" ? "done" : "started";
}

/**
 * A stage's marker: planned, untouched, part done (`share`), or done. Only a
 * complete stage can be done; otherwise all-done shows as a full ring.
 * Counts required lessons only (`requiredLessons`).
 */
export function stageProgress(
  items: Items,
  stage: OutlineStage,
): { state: MarkerState; share: number; done: number; total: number } {
  const lessons = requiredLessons(stage);
  const total = lessons.length;
  if (stage.planned) return { state: "planned", share: 0, done: 0, total };
  const states = lessons.map((l) => lessonState(items, l.slug));
  const done = states.filter((s) => s === "done").length;
  const state =
    done === total && stage.complete
      ? "done"
      : states.some((s) => s !== "todo")
        ? "started"
        : "todo";
  return { state, share: done / total, done, total };
}

export type NextStep = {
  /**
   * start: nothing stored yet. continue: an unfinished lesson exists.
   * review: every lesson done, but a stage isn't complete (drafts).
   * caught-up: every complete stage done, more planned. finished: all done.
   */
  kind: "start" | "continue" | "review" | "caught-up" | "finished";
  lesson: OutlineLesson;
  stage: OutlineStage;
};

/**
 * Where the Start/Continue button goes: the last lesson opened if it isn't
 * done, else the first unfinished one in course order. When every lesson
 * of every complete stage is done, the first lesson of the last stage.
 * Optional lessons are never a target and never hold the learner back.
 */
export function nextStep(
  outline: OutlineStage[],
  items: Items,
): NextStep | null {
  const all = outline.flatMap((stage) =>
    requiredLessons(stage).map((lesson) => ({ lesson, stage })),
  );
  if (all.length === 0) return null;

  const states = all.map(({ lesson }) => lessonState(items, lesson.slug));
  if (states.every((s) => s === "todo")) return { kind: "start", ...all[0] };

  const opened = (e: (typeof all)[number]) =>
    items[lessonItemId(e.lesson.slug)]?.updatedAt ?? "";
  // Ties (nothing opened yet) keep the first, so this falls back to order.
  const lastOpened = (list: typeof all) =>
    list.reduce((best, e) => (opened(e) > opened(best) ? e : best));

  const open = all.filter((_, i) => states[i] !== "done");
  if (open.length > 0) return { kind: "continue", ...lastOpened(open) };
  // Everything is done, but some of it is still a draft: not caught up yet.
  if (outline.some((s) => !s.planned && !s.complete)) {
    return { kind: "review", ...lastOpened(all) };
  }

  const review = all[all.length - 1].stage;
  const morePlanned = outline.some((s) => s.planned && !s.optional);
  return {
    kind: morePlanned ? "caught-up" : "finished",
    lesson: requiredLessons(review)[0],
    stage: review,
  };
}
