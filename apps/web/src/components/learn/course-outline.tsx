"use client";

import { ChevronLeftIcon, DesktopIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { notOutYetSummary, type OutlineStage } from "./catalog";
import { kicker } from "./chrome";
import { useCourseProgress, useLesson } from "./lesson-provider";
import { LessonTools } from "./practice/lesson-tools";
import { lessonState, stageProgress } from "./progress";
import { StatusMarker } from "./status-marker";

/**
 * The lesson sidebar (xl) and the outline drawer (below xl): the written
 * stages on a rail, the current stage open, the current lesson marked. The
 * planned stages fold into one line that links to the route on the course
 * home.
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
  const { items: lessonItems, tools } = useLesson();
  // Opening a lesson stores it; it counts as started once something in it is answered or run.
  const touched = lessonItems.some((item) => items[item.id]);
  const written = stages.filter((s) => !s.planned);
  const planned = stages.filter((s) => s.planned && !s.optional);
  const primer = written.flatMap((s) => s.lessons).find((l) => l.primer);
  const primerState = primer && lessonState(items, primer.slug);

  return (
    <nav
      aria-label={inDialog ? undefined : "Course outline"}
      className="text-sm"
    >
      <Link
        href={`/learn/${courseSlug}`}
        className={cn(
          kicker,
          "-my-1.5 inline-flex min-h-11 items-center gap-1 rounded-sm text-site-text-secondary transition-colors hover:text-site-accent-text",
          focusRing,
        )}
      >
        <ChevronLeftIcon aria-hidden className="size-3.5" />
        {courseName}
      </Link>

      <ol className="mt-6 space-y-1">
        {primer && (
          <li className="mb-5">
            <Link
              href={`/learn/${courseSlug}/${primer.slug}`}
              aria-current={primer.slug === current ? "page" : undefined}
              className={cn(
                "-mx-2 flex min-h-10 items-start gap-2.5 rounded-md px-2 py-2 transition-colors",
                primer.slug === current
                  ? "bg-site-accent-subtle font-medium text-site-text"
                  : "text-site-text-secondary hover:bg-site-bg-secondary hover:text-site-text",
                focusRing,
              )}
            >
              <StatusMarker state={primerState ?? "todo"} className="mt-0.5" />
              <span className="min-w-0 flex-1 leading-snug text-pretty">
                <span className="mr-1.5 font-mono text-xs text-site-text-tertiary">
                  Primer
                </span>
                {primer.title}
                <span className="ml-1.5 text-xs font-normal whitespace-nowrap text-site-text-tertiary">
                  Optional
                </span>
                <span className="sr-only">
                  {primerState === "done" ? ", done" : ""}
                </span>
              </span>
            </Link>
          </li>
        )}
        {written.map((stage, i) => {
          const startsGroup =
            !stage.optional &&
            (i === 0 || written[i - 1].where !== stage.where);
          const isCurrent = stage.lessons.some((l) => l.slug === current);
          const progress = stageProgress(items, stage);
          const heading = (
            <>
              <StatusMarker
                // The lesson rows below show progress; the stage only done.
                state={progress.state === "started" ? "todo" : progress.state}
              />
              <span className="w-4 shrink-0 font-mono text-xs text-site-text-tertiary">
                {stage.optional ? "+" : stage.n}
              </span>
              <span className="min-w-0 flex-1 leading-snug text-pretty">
                {stage.title}
              </span>
            </>
          );
          return (
            <li key={stage.n}>
              {startsGroup && (
                <p
                  className={cn(
                    kicker,
                    "mb-2 flex items-center gap-1.5 text-site-text-tertiary",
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
              <details open={isCurrent || undefined} className="group/stage">
                <summary
                  className={cn(
                    "flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-md py-1.5 font-medium text-site-text [&::-webkit-details-marker]:hidden",
                    focusRing,
                  )}
                >
                  {heading}
                  <span className="shrink-0 font-mono text-xs text-site-text-tertiary">
                    {progress.done}/{progress.total}
                    <span className="sr-only"> lessons done</span>
                  </span>
                </summary>
                <ol className="mt-1 mb-2 ml-2 border-l border-site-border pl-3 dark:border-white/8">
                  {stage.lessons
                    .filter((lesson) => !lesson.primer)
                    .map((lesson) => {
                      const here = lesson.slug === current;
                      const stored = lessonState(items, lesson.slug);
                      const state =
                        here && stored === "started" && !touched
                          ? "todo"
                          : stored;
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
                            <span className="w-6 shrink-0 font-mono text-xs leading-5 text-site-text-tertiary">
                              {lesson.number}
                            </span>
                            <span className="min-w-0 flex-1 leading-snug text-pretty">
                              {lesson.title}
                              {lesson.optional && (
                                <span className="ml-1.5 text-xs font-normal whitespace-nowrap text-site-text-tertiary">
                                  Optional
                                </span>
                              )}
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
            </li>
          );
        })}
        {planned.length > 0 && (
          <li className="mt-4">
            <Link
              href={`/learn/${courseSlug}#stage-${planned[0].n}`}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-md py-1.5 text-site-text-tertiary transition-colors hover:text-site-text",
                focusRing,
              )}
            >
              <StatusMarker state="planned" />
              <span className="min-w-0 flex-1 leading-snug text-pretty">
                {notOutYetSummary(stages)}
              </span>
            </Link>
          </li>
        )}
      </ol>

      {tools && (
        <div className="mt-8 border-t border-site-border pt-3 dark:border-white/8">
          <p className="mb-1 text-xs text-site-text-tertiary">This lesson</p>
          <LessonTools {...tools} />
        </div>
      )}

      <p
        className={cn(
          "border-t border-site-border pt-4 text-xs leading-relaxed text-site-text-tertiary dark:border-white/8",
          tools ? "mt-4" : "mt-8",
        )}
      >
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
