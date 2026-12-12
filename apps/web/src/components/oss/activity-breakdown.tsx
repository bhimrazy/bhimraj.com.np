import {
  getOSSActivity,
  getOSSActivitySearchUrls,
  getOSSStats,
  type OSSActivityMetric,
} from "@bhimrazy/github";
import { surfaceInteractive } from "@/components/surface";
import { atLeast } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tile = {
  metric: OSSActivityMetric;
  label: string;
  hint: string;
  /** What the GitHub link shows; defaults to the search that reproduces the count. */
  linkLabel?: string;
};

/** Reviews lead: it's the metric a merged-PR count hides the most. */
const SECONDARY: readonly Tile[] = [
  {
    metric: "issuesResolved",
    label: "Issues resolved",
    hint: "Closed by my merged pull requests",
    // The search lists the PRs; the number is the distinct issues they closed.
    linkLabel: "See the PRs",
  },
  {
    metric: "issuesHelped",
    label: "Issues helped on",
    hint: "Other people's issues I've weighed in on",
  },
  {
    metric: "prsOpen",
    label: "PRs in review",
    hint: "Open at the last sync, awaiting review",
  },
  {
    metric: "issuesOpened",
    label: "Issues reported",
    hint: "Bugs and proposals I've filed",
  },
];

const tileClass = cn(
  surfaceInteractive,
  "group flex flex-col p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent",
);

function VerifyHint({ label }: { label?: string }) {
  return (
    <span className="mt-auto pt-3 font-mono text-2xs whitespace-nowrap text-site-text-tertiary transition-colors group-hover:text-site-accent-text">
      {label ?? (
        <>
          Verify<span className="hidden sm:inline"> on GitHub</span>
        </>
      )}{" "}
      ↗
    </span>
  );
}

/** Two bars that make the reviewed-to-merged ratio visible at a glance. */
function ReviewedVsMerged({
  reviewed,
  merged,
}: {
  reviewed: number;
  merged: number;
}) {
  const rows = [
    { label: "Reviewed for others", value: reviewed, bar: "bg-site-accent" },
    { label: "Merged of my own", value: merged, bar: "bg-site-text-tertiary" },
  ];
  return (
    <dl
      aria-label="Reviewed versus merged pull requests"
      className="relative mt-5 mb-2 flex max-w-sm flex-col gap-2"
    >
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[1fr_auto] gap-x-3">
          <dt className="font-mono text-2xs tracking-[1px] text-site-text-tertiary uppercase">
            {row.label}
          </dt>
          <dd className="font-mono text-2xs text-site-text-secondary tabular-nums">
            {atLeast(row.value)}
          </dd>
          <dd className="col-span-2 h-1.5 overflow-hidden rounded-full bg-site-bg-tertiary">
            <span
              className={cn("block h-full rounded-full", row.bar)}
              style={{ width: `${(row.value / reviewed) * 100}%` }}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The maintainer work a merged-PR count misses — reviews, resolved issues,
 * support threads — each linking to the GitHub search that produced it.
 */
export function ActivityBreakdown() {
  const activity = getOSSActivity();
  const urls = getOSSActivitySearchUrls();
  const { totalPrs } = getOSSStats();

  const reviewRatio = totalPrs > 0 ? activity.prsReviewed / totalPrs : 0;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <a
        href={urls.prsReviewed}
        target="_blank"
        rel="nofollow noopener noreferrer"
        className={cn(tileClass, "col-span-2 sm:p-7 lg:row-span-2")}
      >
        <span className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-site-accent-subtle blur-3xl" />
        <span className="relative font-mono text-2xs tracking-[1.5px] text-site-accent-text uppercase">
          Code review
        </span>
        <span className="relative mt-4 font-display text-5xl font-bold tracking-tight text-site-text sm:text-6xl">
          {atLeast(activity.prsReviewed)}
        </span>
        <span className="relative mt-1 font-display text-lg font-semibold text-site-text">
          PRs reviewed for other contributors
        </span>
        {reviewRatio > 1 && (
          <>
            <p className="relative mt-3 max-w-sm text-sm leading-relaxed text-site-text-secondary">
              That&apos;s{" "}
              <strong className="font-semibold text-site-accent-text">
                {reviewRatio.toFixed(1)}×
              </strong>{" "}
              the {atLeast(totalPrs)} pull requests of my own that have merged.
            </p>
            <ReviewedVsMerged
              reviewed={activity.prsReviewed}
              merged={totalPrs}
            />
          </>
        )}
        <span className="relative mt-auto">
          <VerifyHint />
        </span>
      </a>

      {SECONDARY.map((tile) => (
        <a
          key={tile.metric}
          href={urls[tile.metric]}
          target="_blank"
          rel="nofollow noopener noreferrer"
          className={tileClass}
        >
          <span className="flex items-center gap-2 font-display text-[26px] font-bold tracking-tight text-site-text tabular-nums sm:text-[28px]">
            {/* Open PRs go up and down, so no floor. */}
            {tile.metric === "prsOpen"
              ? activity[tile.metric]
              : atLeast(activity[tile.metric])}
            {tile.metric === "prsOpen" && (
              <span
                role="img"
                aria-label="Open"
                className="size-2 rounded-full bg-site-success"
              />
            )}
          </span>
          <span className="mt-1 text-sm font-medium text-site-text">
            {tile.label}
          </span>
          <span className="mt-0.5 text-xs leading-snug text-site-text-tertiary">
            {tile.hint}
          </span>
          <VerifyHint label={tile.linkLabel} />
        </a>
      ))}
    </div>
  );
}
