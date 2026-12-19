import Link from "next/link";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { formatHours } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PREVIEW_STEPS } from "./paths";
import type { ResolvedPath } from "./resources";

/** A path in brief: what it gets you, and its steps in order. */
export function PathCard({ path }: { path: ResolvedPath }) {
  return (
    <Link
      href={`/resources/paths/${path.slug}`}
      className={cn(
        surfaceInteractive,
        "group flex h-full flex-col p-5 sm:p-6",
        focusRing,
      )}
    >
      <p className="font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
        {path.steps.length} steps
        {path.totalSec > 0 && ` · ${formatHours(path.totalSec)} of lectures`}
      </p>
      <h3 className="mt-2 font-display text-lg leading-snug font-semibold tracking-tight text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
        {path.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary">
        {path.promise}
      </p>
      <ol
        aria-label="Steps"
        className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-2xs text-site-text-secondary"
      >
        {path.steps.slice(0, PREVIEW_STEPS).map((step, index) => (
          <li key={step.resource.slug} className="flex items-center gap-1.5">
            {index > 0 && (
              <span aria-hidden className="text-site-text-tertiary">
                →
              </span>
            )}
            <span className="rounded-md bg-site-bg-tertiary px-2 py-0.5">
              {step.resource.stepName}
            </span>
          </li>
        ))}
        {path.steps.length > PREVIEW_STEPS && (
          <li className="text-site-text-tertiary">
            +{path.steps.length - PREVIEW_STEPS} more
          </li>
        )}
      </ol>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-site-accent-text">
        View path
        <span
          aria-hidden
          className="transition-transform group-hover:translate-x-0.5"
        >
          →
        </span>
      </span>
    </Link>
  );
}
