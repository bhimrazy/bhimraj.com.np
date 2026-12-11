import { CheckIcon } from "@radix-ui/react-icons";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type MarkerState = "planned" | "todo" | "started" | "done";

const SIZES = {
  /** Sidebar and lesson rows. */
  sm: { box: "size-4", r: 7, view: 16, check: "size-3", stroke: 1.5 },
  /** Route map stations and the stage rail. */
  md: { box: "size-8", r: 15, view: 32, check: "size-4", stroke: 2 },
} as const;

/**
 * A station on "the line": dotted when planned, an outline when not started,
 * a ring that fills with `share` while in progress, filled with a check when
 * done. State changes only change colour, so loading progress moves nothing.
 * Decorative: callers put the state in text.
 */
export function StatusMarker({
  state,
  size = "sm",
  share = 0,
  current = false,
  children,
  className,
}: {
  state: MarkerState;
  size?: keyof typeof SIZES;
  /** 0–1, drawn as an arc while `started`. */
  share?: number;
  /** "You are here": an outer ring. */
  current?: boolean;
  /** The station's number, for `md`. */
  children?: ReactNode;
  className?: string;
}) {
  const s = SIZES[size];
  const circumference = 2 * Math.PI * s.r;
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full border font-medium font-mono text-xs transition-colors duration-500 motion-reduce:transition-none",
        s.box,
        state === "done" &&
          "border-site-accent bg-site-accent text-site-on-accent",
        state === "started" &&
          "border-site-accent/50 bg-site-card text-site-text",
        state === "todo" &&
          "border-site-text-tertiary bg-site-card text-site-text",
        // Small planned markers drop the ring for a dot, so they can't pass
        // for "not started".
        state === "planned" &&
          (size === "sm"
            ? "border-transparent"
            : "border-site-text-tertiary/70 border-dotted bg-site-bg text-site-text-tertiary"),
        current && "outline-2 outline-site-accent/60 outline-offset-2",
        className,
      )}
    >
      {state === "started" && share > 0 && (
        <svg
          aria-hidden
          viewBox={`0 0 ${s.view} ${s.view}`}
          className={cn("absolute -inset-px -rotate-90", s.box)}
        >
          <circle
            cx={s.view / 2}
            cy={s.view / 2}
            r={s.r}
            fill="none"
            strokeWidth={s.stroke}
            strokeLinecap="round"
            strokeDasharray={`${Math.min(1, share) * circumference} ${circumference}`}
            className="stroke-site-accent"
          />
        </svg>
      )}
      {state === "done" ? (
        <CheckIcon className={s.check} />
      ) : size === "sm" ? (
        (state === "started" && (
          <span className="size-1.5 rounded-full bg-site-accent" />
        )) ||
        (state === "planned" && (
          <span className="size-1 rounded-full bg-site-text-tertiary" />
        ))
      ) : (
        children
      )}
    </span>
  );
}
