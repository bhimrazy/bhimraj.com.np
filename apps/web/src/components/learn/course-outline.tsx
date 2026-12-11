"use client";

import { ChevronLeftIcon, DesktopIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import type { OutlineStage } from "./catalog";
import { useCourseProgress } from "./lesson-provider";
import { lessonState, stageProgress } from "./progress";
import { StatusMarker } from "./status-marker";

/**
 * The lesson sidebar (xl) and the outline drawer (below xl): every stage on
 * a rail, the current stage open, the current lesson marked. Planned stages
 * are one muted line and never links.
 */
export function CourseOutline({
  courseSlug,
  courseName,
  stages,
  current,
  inDialog = false,
}: {
  courseSlug: string;
  courseName: string;
  stages: OutlineStage[];
  /** The open lesson's slug. */
  current: string;
  /** In the drawer, the dialog already carries the name. */
  inDialog?: boolean;
}) {
  const { items } = useCourseProgress();

  return (
    <nav
      aria-label={inDialog ? undefined : "Course outline"}
      className="text-sm"
    >
      <Link
        href={`/learn/${courseSlug}`}
        className={cn(
          "-my-1.5 inline-flex min-h-11 items-center gap-1 rounded-sm font-mono text-site-text-secondary text-xs uppercase tracking-[1.5px] transition-colors hover:text-site-accent-text",
          focusRing,
        )}
      >
        <ChevronLeftIcon aria-hidden className="size-3.5" />
        {courseName}
      </Link>

      <ol className="mt-6 space-y-1">
        {stages.map((stage, i) => {
          const startsGroup =
            !stage.optional && (i === 0 || stages[i - 1].where !== stage.where);
          const isCurrent = stage.lessons.some((l) => l.slug === current);
          const progress = stageProgress(items, stage);
          const heading = (
            <>
              <StatusMarker
                // The lesson rows below show progress; the stage only done.
                state={progress.state === "started" ? "todo" : progress.state}
              />
              <span className="w-4 shrink-0 font-mono text-site-text-tertiary text-xs">
                {stage.optional ? "+" : stage.n}
              </span>
              <span className="min-w-0 flex-1 text-pretty leading-snug">
                {stage.title}
              </span>
            </>
          );
          return (
            <li key={stage.n}>
              {startsGroup && (
                <p
                  className={cn(
                    "mb-2 flex items-center gap-1.5 font-mono text-2xs text-site-text-tertiary uppercase tracking-[1.5px]",
                    i > 0 && "mt-5",
                  )}
                >
                  {stage.where === "local" && (
                    <DesktopIcon aria-hidden className="size-3" />
                  )}
                  {stage.where === "local"
                    ? "On your machine"
                    : "In your browser"}
                </p>
              )}
              {stage.optional && (
                <p className="mt-5 mb-2 font-mono text-2xs text-site-text-tertiary uppercase tracking-[1.5px]">
                  Optional
                </p>
              )}
              {stage.planned ? (
                <p className="flex items-start gap-2.5 py-1.5 text-site-text-tertiary">
                  {heading}
                  <span className="sr-only">, planned</span>
                </p>
              ) : (
                <details open={isCurrent || undefined} className="group/stage">
                  <summary
                    className={cn(
                      "flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-md py-1.5 font-medium text-site-text [&::-webkit-details-marker]:hidden",
                      focusRing,
                    )}
                  >
                    {heading}
                    <span className="shrink-0 font-mono text-site-text-tertiary text-xs">
                      {progress.done}/{stage.lessons.length}
                      <span className="sr-only"> lessons done</span>
                    </span>
                  </summary>
                  <ol className="mt-1 mb-2 ml-2 border-site-border border-l pl-3 dark:border-white/8">
                    {stage.lessons.map((lesson) => {
                      const here = lesson.slug === current;
                      const state = lessonState(items, lesson.slug);
                      return (
                        <li key={lesson.slug}>
                          <Link
                            href={`/learn/${courseSlug}/${lesson.slug}`}
                            aria-current={here ? "page" : undefined}
                            className={cn(
                              "flex min-h-10 items-start gap-2.5 rounded-md px-2 py-2 transition-colors",
                              here
                                ? "bg-site-accent-subtle font-medium text-site-text"
                                : "text-site-text-secondary hover:bg-site-bg-secondary hover:text-site-text",
                              focusRing,
                            )}
                          >
                            <StatusMarker state={state} className="mt-0.5" />
                            <span className="w-6 shrink-0 font-mono text-site-text-tertiary text-xs leading-5">
                              {lesson.number}
                            </span>
                            <span className="min-w-0 flex-1 text-pretty leading-snug">
                              {lesson.title}
                              <span className="sr-only">
                                {state === "done" ? ", done" : ""}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </details>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-8 border-site-border border-t pt-4 text-site-text-tertiary text-xs leading-relaxed dark:border-white/8">
        Progress is saved in this browser.{" "}
        <Link
          href={`/learn/${courseSlug}#progress`}
          className={cn(
            "-my-3 inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 transition-colors hover:text-site-text",
            focusRing,
          )}
        >
          Back it up
        </Link>
      </p>
    </nav>
  );
}
