import Link from "next/link";
import type { ResolvedPath } from "@/components/resources/resources";
import { surface } from "@/components/surface";
import { formatHours } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The learning paths, one row each. Their steps are on the path's own page. */
export function PathRows({ paths }: { paths: ResolvedPath[] }) {
  return (
    <ul
      className={cn(
        surface,
        "divide-y divide-site-border/60 dark:divide-white/5",
      )}
    >
      {paths.map((path) => (
        <li key={path.slug}>
          <Link
            href={`/resources/paths/${path.slug}`}
            className="group flex flex-col gap-1.5 px-5 py-4 transition-colors hover:bg-site-bg-secondary/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-accent sm:px-6 lg:grid lg:grid-cols-[23rem_1fr_auto] lg:items-baseline lg:gap-6 dark:hover:bg-white/3"
          >
            <h4 className="font-display text-base leading-snug font-semibold text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
              {path.title}
            </h4>
            <p className="text-sm leading-relaxed text-pretty text-site-text-secondary">
              {path.promise}
            </p>
            <p className="font-mono text-2xs whitespace-nowrap text-site-text-tertiary lg:text-right">
              {path.steps.length} steps
              {path.totalSec > 0 &&
                ` · ${formatHours(path.totalSec)} of lectures`}
              <span
                aria-hidden
                className="ml-2 inline-block text-sm text-site-accent-text transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
