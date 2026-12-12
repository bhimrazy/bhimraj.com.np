"use client";

import { DesktopIcon, PlusIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { Chip } from "@/components/chip";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { notOutYet, notOutYetSummary, type OutlineStage } from "./catalog";
import { kicker } from "./chrome";
import { useCourseProgress } from "./lesson-provider";
import { type Items, lessonState, nextStep, stageProgress } from "./progress";
import { StatusMarker } from "./status-marker";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** What the tokenizer can do after a stage, without the "Your tokenizer" every line starts with. */
function canShort(stage: OutlineStage): string {
  const rest = stage.can.replace(/^Your tokenizer /, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Under a written station's name; a stage in progress counts its done lessons. */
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

const where = (stage: OutlineStage) =>
  stage.optional
    ? "Optional"
    : stage.where === "local"
      ? "On your machine"
      : "In your browser";

/** Literal class names, so Tailwind generates them. */
const SPAN = [
  "",
  "col-span-1",
  "col-span-2",
  "col-span-3",
  "col-span-4",
  "col-span-5",
  "col-span-6",
  "col-span-7",
  "col-span-8",
] as const;

/** Consecutive stages that run in the same place. */
function groups(stages: OutlineStage[]) {
  const runs: { label: string; size: number }[] = [];
  for (const stage of stages) {
    const label = where(stage);
    const last = runs.at(-1);
    if (last?.label === label) last.size++;
    else runs.push({ label, size: 1 });
  }
  return runs;
}

/** The "you are here" stage: where Continue points. */
function hereStage(stages: OutlineStage[], items: Items) {
  const step = nextStep(stages, items);
  return step?.kind === "continue" ? step.stage.n : null;
}

/**
 * The course as one horizontal line of stations, desktop only. Each written
 * stage links to its section in the stage list; planned ones are plain text.
 */
export function RouteMap({ stages }: { stages: OutlineStage[] }) {
  const { items } = useCourseProgress();
  const here = hereStage(stages, items);

  return (
    <nav aria-label="Course route" className="hidden lg:block">
      <div aria-hidden className="grid auto-cols-fr grid-flow-col gap-x-3">
        {groups(stages).map((g) => (
          <p
            key={g.label}
            className={cn(
              SPAN[g.size],
              kicker,
              "flex items-center gap-1.5 border-b border-site-border pb-2 text-site-text-tertiary dark:border-white/8",
              g.label === "Optional" &&
                "border-transparent dark:border-transparent",
            )}
          >
            {g.label === "On your machine" && (
              <DesktopIcon className="size-3" />
            )}
            {g.label !== "Optional" && g.label}
          </p>
        ))}
      </div>
      <ol className="mt-5 grid auto-cols-fr grid-flow-col gap-x-3">
        {stages.map((stage, i) => {
          const marker = stageProgress(items, stage);
          const previous = i > 0 ? stageProgress(items, stages[i - 1]) : null;
          const station = (
            <>
              <StatusMarker
                size="md"
                state={marker.state}
                share={marker.share}
                current={here === stage.n}
                className="relative z-10"
              >
                {stage.optional ? <PlusIcon /> : stage.n}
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
              {stage.planned ? (
                // What the stop gives you says more than "Planned" seven times; the dotted marker says planned.
                <span className="mt-1 block text-xs leading-snug text-pretty text-site-text-tertiary">
                  {canShort(stage)}
                </span>
              ) : (
                // Each part brings its own leading dot; the negative margin
                // and overflow clip the dot of whichever part starts a row,
                // so a wrapped row never ends or starts on a lone "·".
                <span className="mt-1 block overflow-hidden font-mono text-2xs text-site-text-tertiary">
                  <span className="-ml-[2ch] flex flex-wrap">
                    {stageFacts(stage, marker)
                      .split(" · ")
                      .map((part) => (
                        <span
                          key={part}
                          className="whitespace-nowrap before:inline-block before:w-[2ch] before:text-center before:content-['·']"
                        >
                          {part}
                        </span>
                      ))}
                  </span>
                </span>
              )}
              <span className="sr-only">
                {`, stage ${stage.n}, ${where(stage).toLowerCase()}, ${stageStateText(stage, marker)}`}
                {here === stage.n ? ", you are here" : ""}
              </span>
            </>
          );
          return (
            <li key={stage.n} className="relative">
              {previous && (
                <Segment
                  kind={
                    stage.optional
                      ? "dashed"
                      : stage.planned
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
                <Link
                  href={`#stage-${stage.n}`}
                  className={cn(
                    "group -m-1.5 flex flex-col items-start rounded-lg p-1.5",
                    focusRing,
                  )}
                >
                  {station}
                </Link>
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
function Segment({ kind }: { kind: "solid" | "done" | "dotted" | "dashed" }) {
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
        strokeDasharray={
          kind === "dotted" ? "1 5" : kind === "dashed" ? "6 4" : undefined
        }
        strokeLinecap={kind === "dotted" ? "round" : undefined}
        className={cn(
          "transition-colors duration-500 motion-reduce:transition-none",
          kind === "done" && "stroke-site-accent",
          kind === "solid" && "stroke-site-border-hover",
          (kind === "dotted" || kind === "dashed") &&
            "stroke-site-text-tertiary/60",
        )}
      />
    </svg>
  );
}

/**
 * Every stage with its lessons, on a vertical rail. On phones this is the
 * route map; on desktop it's the detail under the map. Stage headings are
 * plain text so nothing is linked twice; lessons link out.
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
  // Each group of stages not out yet gets its word once, on its first stage.
  const firstOfGroup = (stage: OutlineStage, i: number) =>
    stage.planned &&
    !(stages[i - 1]?.planned && stages[i - 1].writing === stage.writing);

  return (
    <ol>
      {stages.map((stage, i) => {
        const marker = stageProgress(items, stage);
        const next = stages[i + 1];
        return (
          <li
            key={stage.n}
            id={`stage-${stage.n}`}
            className={cn(
              "relative scroll-mt-10 pl-12 last:pb-0 sm:pl-14",
              stage.planned ? "pb-6" : "pb-10",
            )}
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
              current={here === stage.n}
              className="absolute top-0 left-0"
            >
              {stage.optional ? <PlusIcon /> : stage.n}
            </StatusMarker>

            {/* Planned stages drop the label: the marker has the number, and "planned" is said once. */}
            {!stage.planned && (
              <p
                className={cn(
                  kicker,
                  "flex items-center gap-1.5 text-site-text-tertiary",
                )}
              >
                {`Stage ${stage.n}`}
                <span aria-hidden>·</span>
                {stage.where === "local" && (
                  <DesktopIcon aria-hidden className="size-3" />
                )}
                {where(stage)}
              </p>
            )}
            {firstOfGroup(stage, i) && (
              <p className={cn(kicker, "mb-1 text-site-text-tertiary")}>
                {notOutYet(stage)}
              </p>
            )}
            {/* Planned stages stay one short block: name and ideas. */}
            <h3
              className={cn(
                "font-display leading-snug font-semibold tracking-tight text-balance",
                stage.planned
                  ? "pt-1 text-base text-site-text-secondary"
                  : "mt-1.5 text-xl text-site-text",
              )}
            >
              {stage.title}
              <span className="sr-only">
                {`, ${stageStateText(stage, marker)}`}
              </span>
            </h3>
            <p
              className={cn(
                "mt-1 text-sm leading-relaxed text-pretty",
                stage.planned
                  ? "text-site-text-tertiary"
                  : "text-site-text-secondary",
              )}
            >
              {stage.planned ? stage.ideas : `${stage.ideas}. ${stage.can}`}
            </p>

            {stage.lessons.length > 0 && (
              <ol className="-mx-2 mt-4 space-y-0.5">
                {stage.lessons.map((lesson) => {
                  const state = lessonState(items, lesson.slug);
                  return (
                    <li key={lesson.slug}>
                      <Link
                        href={`/learn/${courseSlug}/${lesson.slug}`}
                        className={cn(
                          "group flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-site-bg-secondary",
                          focusRing,
                        )}
                      >
                        <StatusMarker state={state} />
                        <span className="w-7 shrink-0 font-mono text-xs text-site-text-tertiary">
                          {lesson.number}
                        </span>
                        <span className="min-w-0 flex-1 text-sm leading-snug font-medium text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
                          {lesson.title}
                          <span className="sr-only">
                            {state === "done"
                              ? ", done"
                              : state === "started"
                                ? ", started"
                                : ""}
                          </span>
                        </span>
                        {lesson.optional && (
                          <Chip tone="neutral">Optional</Chip>
                        )}
                        {lesson.draft && <Chip tone="neutral">Draft</Chip>}
                        <span className="shrink-0 font-mono text-xs text-site-text-tertiary">
                          {lesson.minutes} min
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
}
