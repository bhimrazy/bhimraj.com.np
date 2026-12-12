"use client";

import { cn } from "@/lib/utils";
import { useCourseProgress } from "../lesson-provider";
import { StatusMarker } from "../status-marker";
import { journeyStates, type Segment, type SegmentState } from "./journey";

/** Literal class names, so Tailwind generates them. */
const COLS = [
  "",
  "@2xl:grid-cols-1",
  "@2xl:grid-cols-2",
  "@2xl:grid-cols-3",
  "@2xl:grid-cols-4",
  "@2xl:grid-cols-5",
  "@2xl:grid-cols-6",
  "@2xl:grid-cols-7",
  "@2xl:grid-cols-8",
  "@2xl:grid-cols-9",
  "@2xl:grid-cols-10",
] as const;
const SPAN = [
  "",
  "@2xl:col-span-1",
  "@2xl:col-span-2",
  "@2xl:col-span-3",
  "@2xl:col-span-4",
  "@2xl:col-span-5",
  "@2xl:col-span-6",
] as const;

const STATE_TEXT: Record<SegmentState, string> = {
  origin: "the input",
  planned: "planned",
  todo: "not started",
  started: "in progress",
  done: "done",
};

/** Consecutive segments of one stage. */
function byStage(segments: Segment[]) {
  const groups: { stage: number; items: { s: Segment; i: number }[] }[] = [];
  segments.forEach((s, i) => {
    const last = groups.at(-1);
    if (last?.stage === s.stage) last.items.push({ s, i });
    else groups.push({ stage: s.stage, items: [{ s, i }] });
  });
  return groups;
}

/**
 * Vertical in a narrow container, one row at 42rem and up. The server and
 * the first client render show no progress; colours arrive with it.
 */
export function JourneyStrip({ segments }: { segments: Segment[] }) {
  const { status, items } = useCourseProgress();
  const { states, current } = journeyStates(
    segments,
    status === "ready" ? items : {},
  );
  const groups = byStage(segments);

  return (
    <div className="@container">
      <ol
        className={cn(
          "grid gap-y-4 @2xl:gap-y-0",
          COLS[Math.min(segments.length, COLS.length - 1)],
        )}
      >
        {groups.map((g) => (
          <li key={g.stage} className={SPAN[g.items.length]}>
            <p className="mb-2 font-mono text-2xs text-site-text-tertiary @2xl:mb-3">
              Stage {g.stage}
              {segments[g.items[0].i].planned && (
                <span className="@2xl:hidden"> · planned</span>
              )}
            </p>
            <ol
              className={cn(
                "grid gap-y-2 @2xl:auto-cols-fr @2xl:grid-flow-col",
              )}
            >
              {g.items.map(({ s, i }, j) => {
                const state = states[i];
                const last = i === segments.length - 1;
                const lastInGroup = j === g.items.length - 1;
                const isCurrent = i === current;
                return (
                  <li key={s.id} className="relative flex gap-3 @2xl:block">
                    {!last && (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-5 -bottom-1.5 left-2 border-l @2xl:top-2 @2xl:right-1 @2xl:bottom-auto @2xl:left-5 @2xl:border-t @2xl:border-l-0",
                          segments[i + 1].planned
                            ? "border-dotted border-site-text-tertiary/60"
                            : state === "done" || states[i + 1] === "done"
                              ? "border-site-accent"
                              : "border-site-border-hover",
                          "transition-colors duration-500 motion-reduce:transition-none",
                          lastInGroup && "hidden @2xl:block",
                        )}
                      />
                    )}
                    {state === "origin" ? (
                      <span
                        aria-hidden
                        className="relative block size-4 shrink-0 rounded-sm border border-site-text-tertiary bg-site-card"
                      />
                    ) : (
                      <StatusMarker
                        state={state}
                        current={isCurrent}
                        className="relative"
                      />
                    )}
                    <div className="flex min-w-0 items-baseline gap-2 @2xl:mt-2 @2xl:block @2xl:pr-2">
                      <p
                        className={cn(
                          "shrink-0 text-sm leading-snug font-medium transition-colors duration-500 motion-reduce:transition-none @2xl:text-xs",
                          state === "planned"
                            ? "text-site-text-tertiary"
                            : "text-site-text",
                        )}
                      >
                        {s.label}
                        <span className="sr-only">
                          {`, stage ${s.stage}, ${STATE_TEXT[state]}`}
                          {isCurrent ? ", you are here" : ""}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}
