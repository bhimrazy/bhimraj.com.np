"use client";

import { ChevronDownIcon, DesktopIcon, PlusIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Chip } from "@/components/chip";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import {
  notOutYet,
  notOutYetSummary,
  type OutlineLesson,
  type OutlineStage,
} from "./catalog";
import { kicker } from "./chrome";
import { useCourseProgress } from "./lesson-provider";
import { type Items, lessonState, nextStep, stageProgress } from "./progress";
import { StatusMarker } from "./status-marker";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** "5 lessons · 83 min", or the done count once a stage is started. */
function stageFacts(
  stage: OutlineStage,
  marker: ReturnType<typeof stageProgress>,
) {
  if (marker.state === "started")
    return `${marker.done} of ${marker.total} lessons done`;
  return `${plural(marker.total, "lesson", "lessons")} · ${stage.minutes} min`;
}

/** The state in words, for screen readers; the marker only shows it. */
function stageStateText(
  stage: OutlineStage,
  marker: ReturnType<typeof stageProgress>,
) {
  if (stage.planned) return `${notOutYet(stage)}, not out yet`;
  if (marker.state === "done") return "done";
  if (marker.state === "todo") return "not started";
  return `${marker.done} of ${marker.total} lessons done`;
}

const whereText = (stage: OutlineStage) =>
  stage.where === "local" ? "On your machine" : "In your browser";

/** The "you are here" stage: where Continue points. */
function hereStage(stages: OutlineStage[], items: Items) {
  const step = nextStep(stages, items);
  return step?.kind === "continue" ? step.stage.n : null;
}

/**
 * The main-line stages as one row of stations, desktop only. Each written
 * stage links to its section in the stage list; planned ones are plain text.
 */
export function RouteMap({ stages }: { stages: OutlineStage[] }) {
  const { items } = useCourseProgress();
  const here = hereStage(stages, items);
  const main = stages.filter((s) => !s.optional);

  return (
    <nav aria-label="Course route" className="hidden lg:block">
      <ol className="grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-x-3">
        {main.map((stage, i) => {
          const marker = stageProgress(items, stage);
          const previous = i > 0 ? stageProgress(items, main[i - 1]) : null;
          const station = (
            <>
              <StatusMarker
                size="md"
                state={marker.state}
                share={marker.share}
                current={here === stage.n}
                className="relative z-10"
              >
                {stage.n}
              </StatusMarker>
              <span
                className={cn(
                  "mt-3 block text-sm leading-snug font-medium text-pretty",
                  stage.planned
                    ? "text-site-text-tertiary"
                    : "text-site-text group-hover:text-site-accent-text",
                )}
              >
                {stage.title}
              </span>
              <span className="mt-1 block font-mono text-2xs text-site-text-tertiary">
                {stage.planned ? notOutYet(stage) : stageFacts(stage, marker)}
              </span>
              <span className="sr-only">
                {`, stage ${stage.n}, ${whereText(stage).toLowerCase()}, ${stageStateText(stage, marker)}`}
                {here === stage.n ? ", you are here" : ""}
              </span>
            </>
          );
          return (
            <li key={stage.n} className="relative">
              {previous && (
                <Segment
                  kind={
                    stage.planned
                      ? "dotted"
                      : previous.state === "done"
                        ? "done"
                        : "solid"
                  }
                />
              )}
              {stage.planned ? (
                <div className="flex flex-col items-start">{station}</div>
              ) : (
                // A plain anchor, so the hash change opens the folded stage.
                <a
                  href={`#stage-${stage.n}`}
                  className={cn(
                    "group -m-1.5 flex flex-col items-start rounded-lg p-1.5",
                    focusRing,
                  )}
                >
                  {station}
                </a>
              )}
            </li>
          );
        })}
      </ol>
      <PlannedNote stages={stages} className="mt-6 text-right" />
    </nav>
  );
}

/** What is not out yet, said once instead of on every stop. */
function PlannedNote({
  stages,
  className,
}: {
  stages: OutlineStage[];
  className?: string;
}) {
  const summary = notOutYetSummary(stages);
  if (!summary) return null;
  return (
    <p className={cn("text-xs text-site-text-tertiary", className)}>
      <span
        aria-hidden
        className="mr-2 inline-block w-5 border-t-2 border-dotted border-site-text-tertiary/60 align-middle"
      />
      {summary}
    </p>
  );
}

/** The line from the previous station's marker to this one's. */
function Segment({ kind }: { kind: "solid" | "done" | "dotted" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 2"
      preserveAspectRatio="none"
      // From the previous marker's centre (one column plus the gap back) to this one's.
      className="absolute top-4 right-[calc(100%-1rem)] h-0.5 w-[calc(100%+0.75rem)] -translate-y-1/2"
    >
      <line
        x1="0"
        y1="1"
        x2="100"
        y2="1"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeDasharray={kind === "dotted" ? "1 5" : undefined}
        strokeLinecap={kind === "dotted" ? "round" : undefined}
        className={cn(
          "transition-colors duration-500 motion-reduce:transition-none",
          kind === "done" && "stroke-site-accent",
          kind === "solid" && "stroke-site-border-hover",
          kind === "dotted" && "stroke-site-text-tertiary/60",
        )}
      />
    </svg>
  );
}

/** Main-line stages split where they run; optional stages close the last group. */
function groups(stages: OutlineStage[]) {
  const runs: { where: OutlineStage["where"]; stages: OutlineStage[] }[] = [];
  for (const stage of stages) {
    const last = runs.at(-1);
    if (last && (stage.optional || last.where === stage.where)) {
      last.stages.push(stage);
    } else {
      runs.push({ where: stage.where, stages: [stage] });
    }
  }
  return runs;
}

/** `#stage-3` → 3. */
const stageFromHash = (hash: string) => {
  const match = /^#stage-(\d+)$/.exec(hash);
  return match ? Number(match[1]) : null;
};

/**
 * Every stage with its lessons, on a vertical rail, in two groups: in the
 * browser, then on your machine. The current stage is open (stage 1 for a
 * new visitor); the rest fold to one line. The primer leads, outside the
 * stages.
 */
export function StageList({
  stages,
  courseSlug,
}: {
  stages: OutlineStage[];
  courseSlug: string;
}) {
  const { items } = useCourseProgress();
  const here = hereStage(stages, items);
  const openByDefault = here ?? stages[0]?.n;
  // What the visitor opened or closed; anything else follows `here`.
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const primer = stages.flatMap((s) => s.lessons).find((l) => l.primer);

  // A route-map click or a shared #stage-N link opens that stage.
  useEffect(() => {
    const open = () => {
      const n = stageFromHash(window.location.hash);
      if (n !== null) setToggled((t) => ({ ...t, [n]: true }));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <div className="space-y-10">
      {primer && (
        // pl-2 centres its small marker under the stage markers.
        <div className="pl-2">
          <LessonRow
            lesson={primer}
            href={`/learn/${courseSlug}/${primer.slug}`}
            items={items}
            label="Primer"
          />
        </div>
      )}
      {groups(stages).map((group) => (
        <section key={group.where} aria-labelledby={`stages-${group.where}`}>
          <h3
            id={`stages-${group.where}`}
            className={cn(
              kicker,
              "mb-5 flex items-center gap-1.5 text-site-text-tertiary",
            )}
          >
            {group.where === "local" && (
              <DesktopIcon aria-hidden className="size-3" />
            )}
            {group.where === "local" ? "On your machine" : "In your browser"}
          </h3>
          <ol>
            {group.stages.map((stage, i) => (
              <StageItem
                key={stage.n}
                stage={stage}
                next={group.stages[i + 1]}
                firstPlanned={
                  stage.planned &&
                  !(
                    group.stages[i - 1]?.planned &&
                    group.stages[i - 1].writing === stage.writing
                  )
                }
                open={toggled[stage.n] ?? stage.n === openByDefault}
                onToggle={(open) =>
                  setToggled((t) =>
                    t[stage.n] === open ? t : { ...t, [stage.n]: open },
                  )
                }
                current={here === stage.n}
                items={items}
                courseSlug={courseSlug}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function StageItem({
  stage,
  next,
  firstPlanned,
  open,
  onToggle,
  current,
  items,
  courseSlug,
}: {
  stage: OutlineStage;
  next: OutlineStage | undefined;
  /** Each run of stages not out yet gets its word once, on its first stage. */
  firstPlanned: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  current: boolean;
  items: Items;
  courseSlug: string;
}) {
  const marker = stageProgress(items, stage);
  const lessons = stage.lessons.filter((l) => !l.primer);

  return (
    <li
      id={`stage-${stage.n}`}
      className="relative scroll-mt-24 pb-5 pl-12 last:pb-0 sm:pl-14"
    >
      {next && (
        <span
          aria-hidden
          className={cn(
            "absolute top-10 bottom-2 left-4 w-0 -translate-x-1/2 border-l-2 transition-colors duration-500 motion-reduce:transition-none",
            next.planned
              ? "border-dotted border-site-text-tertiary/50"
              : marker.state === "done"
                ? "border-site-accent"
                : "border-site-border-hover",
          )}
        />
      )}
      <StatusMarker
        size="md"
        state={marker.state}
        share={marker.share}
        current={current}
        className="absolute top-0 left-0"
      >
        {stage.optional ? <PlusIcon /> : stage.n}
      </StatusMarker>

      {stage.planned ? (
        // Planned stages stay one short block: name and ideas.
        <div className="pt-1">
          {firstPlanned && (
            <p className={cn(kicker, "mb-1 text-site-text-tertiary")}>
              {notOutYet(stage)}
            </p>
          )}
          <p className="font-display text-base leading-snug font-semibold tracking-tight text-site-text-secondary">
            {stage.title}
            <span className="sr-only">{`, ${stageStateText(stage, marker)}`}</span>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-pretty text-site-text-tertiary">
            {stage.ideas}
          </p>
        </div>
      ) : (
        <details
          open={open}
          onToggle={(e) => onToggle(e.currentTarget.open)}
          className="group/stage"
        >
          <summary
            className={cn(
              "-mx-2 flex min-h-8 cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-lg px-2 [&::-webkit-details-marker]:hidden",
              focusRing,
            )}
          >
            <span className="font-display text-xl leading-8 font-semibold tracking-tight text-balance text-site-text">
              {stage.title}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-xs text-site-text-tertiary">
              {stageFacts(stage, marker)}
              <ChevronDownIcon
                aria-hidden
                className="size-3.5 transition-transform group-open/stage:rotate-180 motion-reduce:transition-none"
              />
            </span>
            <span className="sr-only">{`, ${stageStateText(stage, marker)}`}</span>
          </summary>
          <div className="max-w-xl pb-5">
            <p className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
              {stage.can}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-pretty text-site-text-tertiary">
              {stage.ideas}
            </p>
            <ol className="mt-4 space-y-0.5">
              {lessons.map((lesson) => (
                <li key={lesson.slug}>
                  <LessonRow
                    lesson={lesson}
                    href={`/learn/${courseSlug}/${lesson.slug}`}
                    items={items}
                  />
                </li>
              ))}
            </ol>
          </div>
        </details>
      )}
    </li>
  );
}

/** One lesson: marker, number, title and its time. */
function LessonRow({
  lesson,
  href,
  items,
  label = lesson.number,
}: {
  lesson: OutlineLesson;
  href: string;
  items: Items;
  /** Shown in place of the number. */
  label?: string;
}) {
  const state = lessonState(items, lesson.slug);
  return (
    <Link
      href={href}
      className={cn(
        "group -mx-2 flex min-h-11 max-w-xl items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-site-bg-secondary",
        focusRing,
      )}
    >
      <StatusMarker state={state} />
      <span className="min-w-7 shrink-0 font-mono text-xs text-site-text-tertiary">
        {label}
      </span>
      {/* The time follows the title, so the eye doesn't cross the row for it. */}
      <span className="min-w-0 text-sm leading-snug text-pretty">
        <span className="font-medium text-site-text transition-colors group-hover:text-site-accent-text">
          {lesson.title}
        </span>
        <span className="ml-2 font-mono text-xs whitespace-nowrap text-site-text-tertiary">
          {lesson.minutes} min
        </span>
        <span className="sr-only">
          {state === "done" ? ", done" : state === "started" ? ", started" : ""}
        </span>
      </span>
      {lesson.optional && <Chip tone="neutral">Optional</Chip>}
      {lesson.draft && <Chip tone="neutral">Draft</Chip>}
    </Link>
  );
}
