import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 20×20 stroke glyphs shared by the security figures. */
export const ICONS = {
  shield: "M10 2.5l6 2.5v4.5c0 4-2.6 6.6-6 8-3.4-1.4-6-4-6-8V5z",
  package: "M10 2.5l6.5 3.5v8L10 17.5 3.5 14V6zM3.5 6L10 9.5 16.5 6M10 9.5v8",
  ci: "M15.5 7A6 6 0 1 0 16 12M16 3.5V7h-3.5M8.5 7.5v5l4-2.5z",
  laptop: "M4 4.5h12v8H4zM1.5 15.5h17",
  server: "M3 3.5h14v5H3zM3 11.5h14v5H3zM6 6h.01M6 14h.01",
  branch:
    "M6 3v14M6 13c0-3.5 8-3 8-7M6 4.5a1.5 1.5 0 1 0 0-.01M14 4.5a1.5 1.5 0 1 0 0-.01M6 17a1.5 1.5 0 1 0 0-.01",
  key: "M3.5 13.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8.6 11.4L16 4M13.5 6.5l2 2M11.5 8.5l1.5 1.5",
  clock: "M3 10a7 7 0 1 0 14 0a7 7 0 1 0-14 0M10 6.5V10l2.5 1.5",
  user: "M7 6.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M4 16.5c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5",
  lock: "M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9",
  file: "M5 2.5h7l3.5 3.5v11.5H5zM12 2.5V6h3.5",
  alert: "M10 3l7.5 13.5h-15zM10 8.5V12M10 14.5h.01",
  check: "M4.5 10.5l3.5 3.5 7.5-8",
  cross: "M5.5 5.5l9 9M14.5 5.5l-9 9",
} as const;

export type IconName = keyof typeof ICONS;

/** Decorative: whatever the icon stands for is also written next to it. */
export function Icon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0 stroke-current", className)}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Card({
  highlight = false,
  as: Tag = "div",
  className,
  children,
}: {
  highlight?: boolean;
  as?: "div" | "li";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "min-w-0 rounded-lg border p-3 sm:p-4",
        highlight
          ? "border-site-accent bg-site-accent-subtle"
          : "border-site-border bg-site-card",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardTitle({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "font-display text-base font-medium text-site-text",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function CardText({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "text-sm leading-relaxed text-site-text-secondary",
        className,
      )}
    >
      {children}
    </p>
  );
}

/** Small mono label: dates, kinds, section names. */
export function Label({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p className={cn("font-mono text-xs text-site-text-tertiary", className)}>
      {children}
    </p>
  );
}

export function StepBadge({
  n,
  highlight = false,
}: {
  n: number;
  highlight?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs",
        highlight
          ? "border-site-accent text-site-accent-text"
          : "border-site-border-hover text-site-text-secondary",
      )}
    >
      {n}
    </span>
  );
}

/** Inline code. Posts style it as a chip; `!` keeps that unlayered rule from shrinking it below 12px. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-sm bg-site-bg-secondary px-1 py-0.5 font-mono text-xs! break-words text-site-text">
      {children}
    </code>
  );
}

/** The takeaway line under a figure. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 text-sm leading-relaxed text-site-text-secondary">
      {children}
    </p>
  );
}

function FlowArrow({ label, stack }: { label?: ReactNode; stack: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 pl-3",
        !stack && "sm:flex-col sm:justify-center sm:gap-1 sm:pl-0",
        !stack && (label ? "sm:w-24" : "sm:w-5"),
      )}
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        fill="none"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(
          "size-5 shrink-0 rotate-90 stroke-site-text-tertiary",
          !stack && "sm:rotate-0",
        )}
      >
        <path d="M4 10h12M12 6l4 4-4 4" />
      </svg>
      {label ? (
        <p
          className={cn(
            "font-mono text-xs leading-snug text-site-text-tertiary",
            !stack && "sm:text-center",
          )}
        >
          {label}
        </p>
      ) : null}
    </div>
  );
}

// Static strings so Tailwind sees every template.
const COLUMNS: Record<number, string> = {
  2: "sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
  3: "sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
  4: "sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]",
};

/**
 * Steps with an arrow between each pair: a row from `sm:` up, a column on
 * phones (or always, with `stack`). `via[i]` labels the arrow after step i.
 */
export function Flow({
  via = [],
  stack = false,
  className,
  children,
}: {
  via?: readonly (ReactNode | undefined)[];
  stack?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const steps = Children.toArray(children);
  return (
    <div
      className={cn("grid gap-2", !stack && COLUMNS[steps.length], className)}
    >
      {steps.map((step, i) => (
        <Fragment key={isValidElement(step) ? step.key : i}>
          {i > 0 ? <FlowArrow label={via[i - 1]} stack={stack} /> : null}
          {step}
        </Fragment>
      ))}
    </div>
  );
}
