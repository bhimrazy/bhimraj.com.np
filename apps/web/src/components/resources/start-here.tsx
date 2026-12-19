import Link from "next/link";
import { Fragment } from "react";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { cn } from "@/lib/utils";
import { dotted } from "./resource-card";

export type PathSummary = {
  slug: string;
  title: string;
  /** Each step's code, or its kind ("Talk") when it has none. */
  steps: string[];
  stepCount: number;
  hours: string | null;
};

/** The learning paths, a card each with its steps as small tiles. */
export function StartHere({ paths }: { paths: PathSummary[] }) {
  return (
    <section id="start-here" aria-labelledby="start-here-heading">
      <h2
        id="start-here-heading"
        className="flex items-baseline gap-2.5 font-display text-2xl font-semibold tracking-[-0.01em] text-site-text"
      >
        Start here
        <span className="font-mono text-xs font-normal tracking-normal text-site-text-tertiary">
          {paths.length} learning {paths.length === 1 ? "path" : "paths"}
        </span>
      </h2>
      <p className="mt-1.5 text-sm text-site-text-secondary">
        A few of these in the order I'd take them.
      </p>
      <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {paths.map((path) => (
          <li key={path.slug}>
            <Link
              href={`/resources/paths/${path.slug}`}
              className={cn(
                surfaceInteractive,
                "group flex h-full flex-col p-5",
                focusRing,
              )}
            >
              <span className="font-mono text-2xs tracking-[0.08em] text-site-text-tertiary uppercase">
                {path.stepCount} steps
                {path.hours && ` · ${path.hours}`}
              </span>
              <span className="mt-2 font-display text-[17px] leading-[1.3] font-semibold text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
                {path.title}
              </span>
              <span className="sr-only">
                {`Steps: ${path.steps.join(", then ")}`}
              </span>
              <span
                aria-hidden
                className="mt-auto flex items-center gap-1 pt-6 sm:gap-1.5"
              >
                {path.steps.map((step, i) => (
                  <Fragment key={step}>
                    {i > 0 && (
                      <span
                        aria-hidden
                        className="shrink-0 text-2xs text-site-text-tertiary sm:text-xs"
                      >
                        →
                      </span>
                    )}
                    <span
                      aria-hidden
                      className={cn(
                        dotted,
                        "flex h-12 min-w-0 flex-1 items-end truncate rounded-lg border border-site-border px-1.5 pb-2 font-display text-[11px]/none font-bold tracking-[-0.01em] whitespace-nowrap text-site-text sm:px-2 sm:text-xs/none dark:border-white/6",
                      )}
                    >
                      {step}
                    </span>
                  </Fragment>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
