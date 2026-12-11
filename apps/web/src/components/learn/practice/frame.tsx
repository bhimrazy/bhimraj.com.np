import type { ReactNode } from "react";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";

export const kicker =
  "font-medium font-mono text-[11px] uppercase tracking-[1.5px]";

/** Amber: the one thing to do next. */
export const primaryButton = cn(
  "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-site-accent px-4 font-semibold text-site-on-accent text-sm transition-colors hover:bg-site-accent/85 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-site-accent motion-reduce:transition-none",
  focusRing,
);

export const secondaryButton = cn(
  "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-site-border px-4 font-medium text-site-text text-sm transition-colors hover:border-site-border-hover hover:bg-site-bg-secondary disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none dark:border-white/10",
  focusRing,
);

/** Quiet text actions ("Skip and show it"); still a 44px target. */
export const textButton = cn(
  "inline-flex min-h-11 items-center rounded-sm text-site-text-secondary text-sm underline decoration-site-border-hover underline-offset-4 transition-colors hover:text-site-text hover:decoration-site-text-tertiary motion-reduce:transition-none",
  focusRing,
);

/** Appears at full height with a short fade; instant under reduced motion. */
export const reveal =
  "fade-in animate-in duration-150 motion-reduce:animate-none";

/** Prose from MDX inside a frame (the frame is `not-prose`). */
export const frameProse =
  "space-y-3 text-pretty text-[0.9375rem] text-site-text-secondary leading-relaxed [&_strong]:font-semibold [&_strong]:text-site-text";

/**
 * The card every practice block sits in: hairline border, a mono label that
 * says what kind of block it is. `data-practice` lets it use the wide column
 * like code blocks do (globals.css).
 */
export function PracticeFrame({
  label,
  labelledBy,
  className,
  children,
}: {
  label: ReactNode;
  /** Id of the element that names the block (its question or prompt). */
  labelledBy?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      data-practice
      aria-labelledby={labelledBy}
      className={cn(
        "not-prose my-10 rounded-xl border border-site-border bg-site-card dark:border-white/8",
        className,
      )}
    >
      <p
        className={cn(
          kicker,
          "border-site-border border-b px-4 py-3 text-site-text-secondary sm:px-6 dark:border-white/8",
        )}
      >
        {label}
      </p>
      {children}
    </section>
  );
}

/**
 * A one-sentence result. Announced only when it follows something the
 * learner just did, not when a stored answer is restored on load.
 */
export function Verdict({
  live,
  className,
  children,
}: {
  live: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <>
      <p aria-live="polite" className={cn(className, "empty:m-0")}>
        {live ? children : null}
      </p>
      {!live && children ? <p className={className}>{children}</p> : null}
    </>
  );
}
