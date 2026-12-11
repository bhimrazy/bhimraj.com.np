"use client";

import { CheckIcon } from "@radix-ui/react-icons";
import { useState } from "react";
import {
  problemMessage,
  storageProblem,
} from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "./lesson-provider";
import { lessonState } from "./progress";
import { StatusMarker } from "./status-marker";

type StageInfo = {
  n: number;
  /** What the tokenizer can do after the stage. */
  can: string;
  /** Written and every lesson published; see `OutlineStage.complete`. */
  complete: boolean;
  /** Slugs of the stage's lessons. */
  lessons: string[];
};

const NO_STORAGE =
  "This browser isn't letting the page save progress, so it can't be marked done here.";

/**
 * The end-of-lesson row: "Mark as done", then "Lesson done" with Undo. The
 * button keeps focus through the swap. Only what a click changes is
 * announced, not the state that loads with the page.
 */
export function MarkDone({ stage }: { stage: StageInfo }) {
  const { status, items, report } = useCourseProgress();
  const { lesson, setDone } = useLesson();
  const [announce, setAnnounce] = useState("");
  const [failed, setFailed] = useState(false);
  const done = lessonState(items, lesson) === "done";
  const doneInStage = stage.lessons.filter(
    (slug) => lessonState(items, slug) === "done",
  ).length;
  const problem = status !== "loading" && status !== "ready" ? status : null;

  const toggle = async () => {
    try {
      await setDone(!done);
      setFailed(false);
      setAnnounce(done ? "Marked as not done." : "Lesson done.");
    } catch (error) {
      // A stale or blocked page says so; anything else can be retried.
      report(error);
      setFailed(storageProblem(error) === "unavailable");
      setAnnounce("Couldn't save that.");
    }
  };

  const note = problem
    ? problemMessage(problem, NO_STORAGE)
    : failed
      ? "Couldn't save that. Try again."
      : done
        ? `Stage ${stage.n}: ${doneInStage} of ${stage.lessons.length} ${stage.lessons.length === 1 ? "lesson" : "lessons"} done.`
        : "Your progress stays in this browser.";

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <StatusMarker size="md" state={done ? "done" : "todo"} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-medium text-site-text">
          {done ? "Lesson done" : "Done with this lesson?"}
        </p>
        <p className="mt-0.5 text-pretty text-site-text-secondary text-sm">
          {note}
        </p>
        <p aria-live="polite" className="sr-only">
          {announce}
        </p>
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={problem !== null}
        className={cn(
          "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 font-semibold text-sm transition-colors disabled:opacity-50 max-sm:w-full",
          done
            ? "border border-site-border text-site-text-secondary hover:text-site-text dark:border-white/10"
            : "bg-site-accent text-site-on-accent hover:bg-site-accent/85",
          focusRing,
        )}
      >
        {done ? (
          "Undo"
        ) : (
          <>
            <CheckIcon aria-hidden className="size-4" />
            Mark as done
          </>
        )}
      </button>
    </div>
  );
}

/**
 * The stage's payoff, shown only when the learner has done every lesson of
 * a complete stage: never as a claim about work they haven't done.
 */
export function StageMilestone({ stage }: { stage: StageInfo }) {
  const { items } = useCourseProgress();
  const allDone = stage.lessons.every(
    (slug) => lessonState(items, slug) === "done",
  );
  if (!stage.complete || !allDone) return null;
  return (
    <div className="mt-6 flex gap-4 rounded-2xl border border-site-accent/40 bg-site-accent-subtle p-5 sm:p-6">
      <StatusMarker size="md" state="done" />
      <div className="min-w-0">
        <p className="font-medium font-mono text-[11px] text-site-accent-text uppercase tracking-[1.5px]">
          Stage {stage.n} done
        </p>
        <p className="mt-1.5 text-pretty text-site-text leading-relaxed">
          {stage.can}
        </p>
      </div>
    </div>
  );
}
