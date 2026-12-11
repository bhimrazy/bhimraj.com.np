"use client";

import { CheckIcon } from "@radix-ui/react-icons";
import { useState } from "react";
import { OUT_OF_DATE_MESSAGE } from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "./lesson-provider";
import { lessonState } from "./progress";
import { StatusMarker } from "./status-marker";

/**
 * The end-of-lesson row: "Mark as done", then "Lesson done" with Undo. The
 * button keeps focus through the swap; the change is announced politely.
 */
export function MarkDone({
  stage,
  stageLessons,
}: {
  stage: number;
  /** Slugs of the stage's lessons, for "1 of 3 lessons done". */
  stageLessons: string[];
}) {
  const { status, items } = useCourseProgress();
  const { lesson, setDone } = useLesson();
  const [failed, setFailed] = useState(false);
  const done = lessonState(items, lesson) === "done";
  const doneInStage = stageLessons.filter(
    (slug) => lessonState(items, slug) === "done",
  ).length;
  const blocked = status === "unavailable" || status === "outdated";

  const toggle = async () => {
    try {
      await setDone(!done);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const note = blocked
    ? status === "outdated"
      ? OUT_OF_DATE_MESSAGE
      : "This browser isn't letting the page save progress, so it can't be marked done here."
    : failed
      ? "Couldn't save that. Try again."
      : done
        ? `Stage ${stage}: ${doneInStage} of ${stageLessons.length} ${stageLessons.length === 1 ? "lesson" : "lessons"} done.`
        : "Your progress stays in this browser.";

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <StatusMarker size="md" state={done ? "done" : "todo"} />
      <div aria-live="polite" className="min-w-0 flex-1 basis-48">
        <p className="font-medium text-site-text">
          {done ? "Lesson done" : "Done with this lesson?"}
        </p>
        <p className="mt-0.5 text-pretty text-site-text-secondary text-sm">
          {note}
        </p>
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={blocked}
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
