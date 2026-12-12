import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { kicker } from "../chrome";

/** Appears at full height with a short fade; instant under reduced motion. */
export const reveal =
  "fade-in animate-in duration-150 motion-reduce:animate-none";

/** Prose from MDX inside a frame (the frame is `not-prose`). */
export const frameProse =
  "space-y-3 text-pretty text-[0.9375rem] text-site-text-secondary leading-relaxed [&_strong]:font-semibold [&_strong]:text-site-text";

/**
 * The card every practice block sits in: hairline border, an h3 in mono caps
 * that names the kind of block (with `title` for screen readers, so blocks
 * of one kind stay apart), and an optional `note` in plain words after it.
 * `data-practice` lets it use the wide column like code blocks do.
 */
export function PracticeFrame({
  label,
  note,
  title,
  labelledBy,
  className,
  children,
}: {
  label: string;
  note?: string;
  title?: ReactNode;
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
      <div className="flex flex-wrap items-baseline gap-x-2 border-site-border border-b px-4 py-3 sm:px-5 dark:border-white/8">
        <h3 className={cn(kicker, "text-site-text-secondary")}>
          {label}
          {title && <span className="sr-only">: {title}</span>}
        </h3>
        {note && <p className="text-site-text-tertiary text-xs">{note}</p>}
      </div>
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
