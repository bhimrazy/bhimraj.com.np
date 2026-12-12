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
    "group/arrow inline-flex items-center gap-1.5 rounded-sm font-medium text-site-accent-text text-sm transition-colors hover:text-site-text dark:hover:text-site-accent-hover focus-visible:outline-2 focus-visible:outline-site-accent focus-visible:outline-offset-4",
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
        <p className="text-site-accent-text flex items-center gap-3 font-mono text-[12px] font-medium tracking-[1.5px] uppercase">
          {index && (
            <>
              <span className="text-site-text-tertiary">{index}</span>
              <span aria-hidden className="bg-site-border-hover h-px w-6" />
            </>
          )}
          {eyebrow}
        </p>
        <h2 className="font-display text-site-text mt-3 text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
          {title}
        </h2>
        {description && (
          <p className="text-site-text-secondary mt-3 max-w-xl text-base leading-relaxed text-pretty">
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
  description,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="max-w-3xl">
      <p className="text-site-accent-text font-mono text-[12px] font-medium tracking-[1.5px] uppercase">
        {eyebrow}
      </p>
      <h1 className="font-display text-site-text mt-4 text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl">
        {title}
      </h1>
      {description && (
        <p className="text-site-text-secondary mt-5 max-w-2xl text-base leading-relaxed text-pretty sm:text-[17px]">
          {description}
        </p>
      )}
      {children}
    </header>
  );
}
