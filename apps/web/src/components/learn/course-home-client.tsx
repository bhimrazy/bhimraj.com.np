"use client";

import { ArrowRightIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { useState } from "react";
import { BackupControls } from "@/components/resources/backup-controls";
import { OUT_OF_DATE_MESSAGE } from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import type { OutlineStage } from "./catalog";
import { useCourseProgress } from "./lesson-provider";
import { nextStep } from "./progress";

const LABELS = {
  start: "Start the course",
  continue: "Continue",
  "caught-up": "Review",
  finished: "Review the course",
} as const;

/**
 * The hero's one action. The server renders "Start the course"; once
 * progress loads it may become Continue or Review. Fixed width, so the
 * swap doesn't move the line beside it.
 */
export function StartButton({
  stages,
  courseSlug,
}: {
  stages: OutlineStage[];
  courseSlug: string;
}) {
  const { status, items } = useCourseProgress();
  const step = nextStep(stages, items);
  if (!step) return null;

  const upcoming = stages.find((s) => s.planned && !s.optional);
  const line =
    status === "unavailable"
      ? "This browser can't save progress, so it won't remember where you were."
      : status === "outdated"
        ? OUT_OF_DATE_MESSAGE
        : step.kind === "start"
          ? `Lesson ${step.lesson.number} · about ${step.lesson.minutes} min`
          : step.kind === "continue"
            ? `${step.lesson.number} ${step.lesson.title}`
            : step.kind === "caught-up"
              ? `You're caught up.${upcoming ? ` Stage ${upcoming.n} is being written.` : ""}`
              : "You finished the course.";
  const primary = step.kind === "start" || step.kind === "continue";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      <Link
        href={`/learn/${courseSlug}/${step.lesson.slug}`}
        className={cn(
          "inline-flex h-12 items-center justify-center gap-2 rounded-lg px-6 font-semibold text-base transition-colors sm:min-w-56",
          primary
            ? "bg-site-accent text-site-on-accent hover:bg-site-accent/85"
            : "border border-site-border-hover text-site-text hover:border-site-accent",
          focusRing,
        )}
      >
        {step.kind === "caught-up"
          ? `${LABELS[step.kind]} stage ${step.stage.n}`
          : LABELS[step.kind]}
        <ArrowRightIcon aria-hidden className="size-4" />
      </Link>
      <p
        aria-live="polite"
        className="font-mono text-site-text-tertiary text-xs"
      >
        {line}
      </p>
    </div>
  );
}

/** "Your progress": backup, restore and reset for this course. */
export function ProgressTools() {
  const { course, status, items } = useCourseProgress();
  const [message, setMessage] = useState("");
  const hasProgress = Object.keys(items).length > 0;

  return (
    <div className="text-site-text-secondary text-sm">
      <BackupControls
        course={course}
        disabled={status !== "ready"}
        onMessage={setMessage}
        className="mt-0 border-t-0 pt-0 text-sm"
      />
      {hasProgress && (
        <p className="mt-3 text-site-text-tertiary text-xs">
          Some browsers, Safari among them, clear saved data after 7 days
          without a visit. A backup keeps it safe.
        </p>
      )}
      <p aria-live="polite" className="mt-2 text-site-text-secondary text-xs">
        {status === "unavailable"
          ? "This browser isn't letting the page save progress (private browsing can do this)."
          : status === "outdated"
            ? OUT_OF_DATE_MESSAGE
            : message}
      </p>
    </div>
  );
}
