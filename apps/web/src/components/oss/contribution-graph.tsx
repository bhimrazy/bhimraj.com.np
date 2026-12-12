import type { MonthlyContribution } from "@bhimrazy/github";
import { surface } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * A centred w-44 card overhangs the outer bars on a phone, so the outer thirds
 * anchor to their own edge and grow inward.
 */
function tooltipAnchor(i: number, count: number): string {
  const third = Math.floor(count / 3);
  if (i < third) return "left-0";
  if (i >= count - third) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

export function ContributionGraph({ data }: { data: MonthlyContribution[] }) {
  const max = Math.max(...data.map((d) => d.commits), 1);
  const total = data.reduce((sum, d) => sum + d.commits, 0);
  const peak = data.reduce<MonthlyContribution | null>(
    (a, b) => (a && a.commits >= b.commits ? a : b),
    null,
  );

  return (
    // overflow-visible: tall tooltips may rise above the card's top edge.
    <div className={cn(surface, "overflow-visible p-6 sm:p-7")}>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-site-text">
            Contribution activity
          </h3>
          <p className="mt-1 text-sm text-site-text-secondary">
            {total.toLocaleString()} commits over the last 12 months
          </p>
        </div>
        {peak && peak.commits > 0 && (
          <span className="font-mono text-2xs tracking-[0.5px] text-site-text-tertiary uppercase">
            Peak · {peak.label} {peak.year} · {peak.commits}
          </span>
        )}
      </div>

      {/* Clip is a backstop: a stray tooltip must never widen the page. */}
      <div className="@container flex h-44 items-end gap-1 overflow-x-clip sm:gap-2.5">
        {data.map((d, i) => {
          const heightPct =
            d.commits > 0 ? Math.max((d.commits / max) * 100, 4) : 2;
          const count = `${d.commits} commit${d.commits === 1 ? "" : "s"}`;
          return (
            <div
              key={`${d.year}-${d.month}`}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              {/* A button, so the breakdown opens from the keyboard too. */}
              <button
                type="button"
                className="group relative flex h-full w-full flex-1 cursor-default items-end justify-center rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-accent"
              >
                <span
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-2 block w-44 rounded-lg border border-site-border bg-site-card p-3 text-left opacity-0 shadow-xl shadow-black/10 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/8 dark:bg-site-bg-tertiary",
                    tooltipAnchor(i, data.length),
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2 border-b border-site-border/60 pb-1.5">
                    <span className="font-display text-xs font-semibold text-site-text">
                      {d.label} {d.year}
                    </span>
                    <span className="font-mono text-2xs text-site-accent-text">
                      {count}
                    </span>
                  </span>
                  {d.byRepo.length > 0 ? (
                    <span className="mt-2 block space-y-1">
                      {d.byRepo.map((r) => (
                        <span
                          key={r.repo}
                          className="flex items-center justify-between gap-2 font-mono text-2xs"
                        >
                          <span className="truncate text-site-text-secondary">
                            {r.name}
                          </span>
                          <span className="shrink-0 text-site-text-tertiary">
                            {r.commits}
                          </span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="mt-2 block font-mono text-2xs text-site-text-tertiary">
                      No contributions
                    </span>
                  )}
                </span>

                <span
                  className={cn(
                    "block w-full rounded-t-sm bg-linear-to-t transition-all duration-200 group-hover:from-site-accent/40 group-hover:to-site-accent-hover",
                    d === peak
                      ? "from-site-accent to-site-accent-hover"
                      : "from-site-accent/25 to-site-accent",
                  )}
                  style={{ height: `${heightPct}%` }}
                />
              </button>
              {/* Twelve three-letter labels need about 16.5rem; narrower rows
                  show initials, and the full name stays for screen readers. */}
              <span className="font-mono text-3xs text-site-text-tertiary">
                <span aria-hidden className="@min-[16.5rem]:hidden">
                  {d.label[0]}
                </span>
                <span className="sr-only @min-[16.5rem]:not-sr-only">
                  {d.label}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
