"use client";

import { ArrowRightIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { useState } from "react";
import { BackupControls } from "@/components/resources/backup-controls";
import { problemMessage } from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import {
  courseLength,
  notOutYet,
  type OutlineStage,
  requiredLessons,
} from "./catalog";
import { useCourseProgress } from "./lesson-provider";
import { lessonState, nextStep } from "./progress";

const LABELS = {
  start: "Start the course",
  continue: "Continue",
  review: "Review",
  "caught-up": "Review",
  finished: "Review the course",
} as const;

const NO_STORAGE =
  "This browser isn't letting the page save progress (private browsing can do this).";

/** For a first visit the line beside Start describes the course, not lesson 1.1. */
function courseLine(stages: OutlineStage[]) {
  const { lessons, hours } = courseLength(stages);
  return `Free · ${lessons} lessons · about ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

/**
 * The hero's one action. The server renders "Start the course"; once
 * progress loads it may become Continue or Review. Fixed width, so the
 * swap doesn't move the line beside it. Not a live region: it changes on
 * load, not in answer to anything the visitor did.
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
  const primary = step.kind === "start" || step.kind === "continue";
  const line =
    status !== "loading" && status !== "ready" ? (
      problemMessage(status, NO_STORAGE)
    ) : step.kind === "start" ? (
      courseLine(stages)
    ) : step.kind === "continue" || step.kind === "review" ? (
      `${step.lesson.number} ${step.lesson.title}`
    ) : step.kind === "caught-up" ? (
      <>
        You&apos;re caught up.{" "}
        {upcoming && (
          <a
            href="#next-stage"
            className={cn(
              "rounded-sm underline underline-offset-4 transition-colors hover:text-site-text",
              focusRing,
            )}
          >
            Stage {upcoming.n} is {notOutYet(upcoming)}
          </a>
        )}
      </>
    ) : (
      "You finished the course."
    );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      <Link
        href={`/learn/${courseSlug}/${step.lesson.slug}`}
        className={cn(
          "inline-flex h-12 items-center justify-center gap-2 rounded-lg px-6 text-base font-semibold transition-colors sm:min-w-56",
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
      <p className="font-mono text-xs text-site-text-tertiary">{line}</p>
    </div>
  );
}

/** "2 of 4 lessons done" for a course card; nothing until there is progress. */
export function CourseProgressLine({ stages }: { stages: OutlineStage[] }) {
  const { items } = useCourseProgress();
  const lessons = stages.flatMap(requiredLessons);
  const done = lessons.filter(
    (l) => lessonState(items, l.slug) === "done",
  ).length;
  const opened = lessons.some((l) => lessonState(items, l.slug) !== "todo");
  if (!opened) return null;
  return (
    <p className="text-sm text-site-text-secondary">
      {done} of {lessons.length} lessons done
    </p>
  );
}

/** "Your progress": backup, restore and reset for this course. */
export function ProgressTools() {
  const { course, status, items } = useCourseProgress();
  const [message, setMessage] = useState("");
  const hasProgress = Object.keys(items).length > 0;
  const problem = status !== "loading" && status !== "ready" ? status : null;

  return (
    <div className="text-sm text-site-text-secondary">
      <BackupControls
        course={course}
        disabled={status !== "ready"}
        onMessage={setMessage}
        buttons
        className="mt-0 border-t-0 pt-0 text-sm"
      />
      {hasProgress && (
        <p className="mt-3 text-xs text-site-text-tertiary">
          Some browsers, Safari among them, clear saved data after 7 days
          without a visit. A backup keeps it safe.
        </p>
      )}
      {problem && (
        <p className="mt-2 text-xs text-site-text-secondary">
          {problemMessage(problem, NO_STORAGE)}
        </p>
      )}
      <p aria-live="polite" className="mt-2 text-xs text-site-text-secondary">
        {message}
      </p>
    </div>
  );
}
