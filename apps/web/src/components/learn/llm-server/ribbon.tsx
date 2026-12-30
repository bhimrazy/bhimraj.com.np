import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Block = {
  from: number;
  to: number;
  /** Colour says who, height says what: reading is tall, writing is short. */
  tone: "you-read" | "you-write" | "ben-read" | "seat" | "slow" | "empty";
  label?: string;
};

export type Lane = { name: string; blocks: Block[] };

const TONES: Record<Block["tone"], string> = {
  "you-read": "h-full bg-site-accent forced-colors:bg-[CanvasText]",
  "you-write": "h-1/2 bg-site-accent forced-colors:bg-[CanvasText]",
  "ben-read": "h-full bg-site-info forced-colors:bg-[Highlight]",
  seat: "h-full rounded-sm border border-site-accent bg-site-accent-subtle",
  slow: "h-full rounded-sm border border-dashed border-site-danger bg-site-danger/10",
  empty:
    "h-full bg-[repeating-linear-gradient(135deg,var(--site-border-hover)_0_1px,transparent_1px_6px)]",
};

/** What a kind of block means, beside its picture. */
export function Key({
  tone,
  children,
}: {
  tone: Block["tone"];
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-5">
        <span className={cn("block", TONES[tone])} />
      </span>
      {children}
    </span>
  );
}

function BlocksView({ blocks, span }: { blocks: Block[]; span: number }) {
  return blocks.map((b) => (
    <span
      key={`${b.tone}${b.from}`}
      className={cn(
        "absolute bottom-0 flex items-center justify-center overflow-hidden font-mono text-2xs leading-none text-site-text",
        TONES[b.tone],
      )}
      style={{
        left: `${(b.from / span) * 100}%`,
        // A sliver short, so neighbouring steps stay apart, but never gone.
        width: `max(1px, ${((b.to - b.from) / span) * 100}% - 1px)`,
      }}
    >
      {b.label}
    </span>
  ));
}
const Blocks = memo(BlocksView);

/**
 * Time from left to right, one lane each, uncovered up to `now`. Drawn for
 * the eye only: the labs say the same thing in their promises and outcome.
 */
export function Ribbon({
  lanes,
  span,
  now,
  deadline,
  compact = false,
}: {
  lanes: Lane[];
  span: number;
  now: number;
  /** A promised time, drawn as a line to finish before. */
  deadline?: number;
  /** Lower lanes, for when there can be many. */
  compact?: boolean;
}) {
  const share = Math.min(100, (now / span) * 100);
  const height = compact ? "h-4.5" : "h-6";
  const gap = compact ? "space-y-1" : "space-y-1.5";
  return (
    <div aria-hidden className="flex gap-3">
      <div className={cn("shrink-0", gap)}>
        {lanes.map((lane) => (
          <p
            key={lane.name}
            className={cn(
              "flex items-center font-mono text-2xs whitespace-nowrap text-site-text-secondary",
              height,
            )}
          >
            {lane.name}
          </p>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn("relative", gap)}>
          {lanes.map((lane) => (
            <div
              key={lane.name}
              className={cn(
                "overflow-hidden rounded-sm bg-site-bg-secondary dark:bg-white/4",
                height,
              )}
            >
              <div
                className="relative h-full"
                style={{ clipPath: `inset(0 ${100 - share}% 0 0)` }}
              >
                <Blocks blocks={lane.blocks} span={span} />
              </div>
            </div>
          ))}
          {deadline && (
            <span
              className="absolute inset-y-0 border-l border-dashed border-site-text-secondary"
              style={{ left: `${(deadline / span) * 100}%` }}
            />
          )}
          {share > 0 && share < 100 && (
            <span
              className="absolute inset-y-0 w-px bg-site-text forced-colors:bg-[CanvasText]"
              style={{ left: `${share}%` }}
            />
          )}
        </div>
        <Axis span={span} />
        {deadline && (
          <p
            className="border-l border-dashed border-site-text-secondary pl-1.5 text-xs whitespace-nowrap text-site-text-secondary"
            style={{ marginLeft: `${(deadline / span) * 100}%` }}
          >
            promised: {deadline / 1000} s
          </p>
        )}
      </div>
    </div>
  );
}

/** Seconds under a ribbon; every other label goes where it is narrow. */
export function Axis({ span }: { span: number }) {
  const ticks = Array.from(
    { length: Math.floor(span / 1000) + 1 },
    (_, i) => i,
  );
  return (
    <div
      aria-hidden
      className="@container relative mt-1.5 h-4 font-mono text-3xs text-site-text-tertiary tabular-nums"
    >
      {ticks.map((s) => (
        <span
          key={s}
          className={cn(
            "absolute whitespace-nowrap",
            s > 0 && "-translate-x-1/2",
            s * 1000 === span && "-translate-x-full",
            s % 2 === 1 && "@max-sm:hidden",
          )}
          style={{ left: `${((s * 1000) / span) * 100}%` }}
        >
          {s}
          {s === 0 && <span className="@max-[16rem]:hidden"> s</span>}
        </span>
      ))}
    </div>
  );
}
