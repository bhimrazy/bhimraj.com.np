import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ArrowLinkProps = {
  href: string;
  children: ReactNode;
  external?: boolean;
  className?: string;
};

/** Accent text link with a trailing arrow that nudges on hover. */
export function ArrowLink({
  href,
  children,
  external,
  className,
}: ArrowLinkProps) {
  const classes = cn(
    "group/arrow inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-site-accent-text transition-colors hover:text-site-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-accent dark:hover:text-site-accent-hover",
    className,
  );
  const arrow = (
    <span
      aria-hidden
      className="transition-transform group-hover/arrow:translate-x-0.5"
    >
      {external ? "↗" : "→"}
    </span>
  );

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
      >
        {children}
        {arrow}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
      {arrow}
    </Link>
  );
}

type SectionHeadingProps = {
  /** Two-digit chapter number, e.g. "01" — gives the page a readable spine. */
  index?: string;
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  /** Optional link shown at the right edge (below the text on mobile). */
  action?: { href: string; label: string; external?: boolean };
  className?: string;
};

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "mb-10 flex flex-col gap-5 sm:mb-12 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl">
        <p className="flex items-center gap-3 font-mono text-[12px] font-medium tracking-[1.5px] text-site-accent-text uppercase">
          {index && (
            <>
              <span className="text-site-text-tertiary">{index}</span>
              <span aria-hidden className="h-px w-6 bg-site-border-hover" />
            </>
          )}
          {eyebrow}
        </p>
        <h2 className="mt-3 font-display text-3xl leading-tight font-bold tracking-tight text-balance text-site-text sm:text-4xl">
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-xl text-base leading-relaxed text-pretty text-site-text-secondary">
            {description}
          </p>
        )}
      </div>
      {action && (
        <ArrowLink
          href={action.href}
          external={action.external}
          className="shrink-0"
        >
          {action.label}
        </ArrowLink>
      )}
    </div>
  );
}

/** Page-level heading: the section eyebrow over an h1, for top-level pages. */
export function PageHeader({
  eyebrow,
  title,
  tagline,
  description,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  /** A one-line lead between the title and the description. */
  tagline?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="max-w-3xl">
      <p className="font-mono text-[12px] font-medium tracking-[1.5px] text-site-accent-text uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-4 font-display text-4xl leading-[1.08] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
        {title}
      </h1>
      {tagline && (
        <p className="mt-4 max-w-2xl font-display text-xl leading-snug font-semibold tracking-tight text-balance text-site-text sm:text-2xl">
          {tagline}
        </p>
      )}
      {description && (
        <p
          className={cn(
            "max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]",
            tagline ? "mt-3" : "mt-5",
          )}
        >
          {description}
        </p>
      )}
      {children}
    </header>
  );
}
