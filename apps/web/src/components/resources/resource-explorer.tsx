"use client";

import {
  ChevronDownIcon,
  MagnifyingGlassIcon,
  StarFilledIcon,
} from "@radix-ui/react-icons";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Container } from "@/components/container";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { CardGrid } from "./card-grid";
import {
  alsoCovers,
  countBy,
  type Filters,
  filtersToSearch,
  groupForAll,
  groupsOf,
  haystack,
  hueOf,
  isFiltered,
  kindFiltersOf,
  kindLabel,
  matches,
  NO_FILTERS,
  parseFilters,
  recommendedFirst,
  yearsOf,
} from "./catalogue";
import { ResourceRows } from "./resource-rows";
import type { ResourceCardData } from "./resources";
import {
  GROUP_INFO,
  RESOURCE_KINDS,
  SHORT_KINDS,
  TOPIC_GROUPS,
  type TopicGroup,
} from "./taxonomy";

/**
 * The toolbar and the list: every entry as a row, or cards for the few a
 * filter leaves. The full list renders on the server; filtering happens here,
 * in memory. At this size an index or search library would only add weight.
 */
export function ResourceExplorer({
  resources,
  overview,
}: {
  resources: ResourceCardData[];
  /** The line above the full list: its size and last update. */
  overview: string;
}) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // False until filters are restored from the URL; until then, writing the
  // URL would wipe them. Read here, not with useSearchParams, so the page
  // prerenders without a Suspense boundary.
  const [ready, setReady] = useState(false);
  // The restored state is not a filter action, so it sends no event.
  const isRestore = useRef(true);
  const startRef = useRef<HTMLDivElement>(null);

  const allKinds = RESOURCE_KINDS.filter((k) =>
    resources.some((r) => r.kind === k),
  );
  const hasShort = allKinds.some((k) => SHORT_KINDS.includes(k));
  const topics = TOPIC_GROUPS.filter((g) =>
    resources.some((r) => groupsOf(r.topics).includes(g)),
  );

  useEffect(() => {
    setFilters(parseFilters(window.location.search, allKinds));
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on mount
  }, []);

  const texts = useMemo(
    () => new Map(resources.map((r) => [r.slug, haystack(r)])),
    [resources],
  );
  const years = useMemo(
    () =>
      [...new Set(resources.flatMap((r) => yearsOf(r.terms)))].sort(
        (a, b) => b - a,
      ),
    [resources],
  );
  const queried = resources.filter((r) =>
    matches(r, { ...NO_FILTERS, q: filters.q }, texts.get(r.slug)),
  );
  const visible = queried.filter((r) => matches(r, { ...filters, q: "" }));
  // Each count is what picking that option gives with the other filters kept.
  const without = (drop: Partial<Filters>) =>
    queried.filter((r) => matches(r, { ...filters, q: "", ...drop }));
  const filtered = isFiltered(filters);

  // A filter shortens the page, which can leave the reader at the footer, and
  // on phones a filtered link opens above its results. Runs before the next
  // effect, which clears `isRestore`.
  useEffect(() => {
    const start = startRef.current;
    if (!ready || !start) return;
    const hidden = isRestore.current
      ? isFiltered(filters) && window.scrollY === 0 && !isReturn()
      : start.getBoundingClientRect().top < 0;
    if (hidden) start.scrollIntoView({ block: "start", behavior: "instant" });
  }, [ready, filters]);

  useEffect(() => {
    if (!ready) return;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${filtersToSearch(filters)}`,
    );
    if (isRestore.current) {
      isRestore.current = false;
      return;
    }
    // Debounced so typing a word sends one event, not one per key.
    const id = setTimeout(() => {
      capture("resources_filtered", {
        kind: filters.kind,
        topic: filters.topic,
        year: filters.year,
        query: filters.q.trim().toLowerCase().slice(0, 60) || null,
        results: visible.length,
      });
    }, 800);
    return () => clearTimeout(id);
  }, [ready, filters, visible.length]);

  const topicCounts = countBy(without({ topic: null }), (r) =>
    groupsOf(r.topics),
  );
  const kindCounts = countBy(without({ kind: null }), (r) =>
    kindFiltersOf(r.kind),
  );
  const yearCounts = countBy(without({ year: null }), (r) => yearsOf(r.terms));
  const allCount = without({ topic: null, kind: null }).length;

  const pick = (next: Partial<Filters>) =>
    setFilters((f) => ({ ...f, ...next }));

  const q = filters.q.trim();
  const ordered = recommendedFirst(visible);
  const noun = filters.kind
    ? kindLabel(filters.kind)[
        visible.length === 1 ? "one" : "many"
      ].toLowerCase()
    : visible.length === 1
      ? "entry"
      : "entries";
  const summary = filtered
    ? [
        `${visible.length} ${noun}`,
        filters.topic && ` in ${GROUP_INFO[filters.topic].label}`,
        filters.year && ` from ${filters.year}`,
        q && ` matching “${q}”`,
        ordered[0]?.recommended && " · recommended first",
      ]
        .filter(Boolean)
        .join("")
    : overview;

  return (
    <>
      <div ref={startRef} className="-scroll-mt-2" />
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-30 border-y border-site-border bg-site-bg/92 backdrop-blur-md max-sm:top-[calc(env(safe-area-inset-top)+0.5rem)]">
        <Container className="flex items-center gap-3 px-4 py-3 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-2 max-sm:gap-y-0.5 max-sm:pt-2.5 max-sm:pb-1 sm:px-8">
          <label className="relative block shrink-0 sm:w-40">
            <span className="sr-only">Search resources</span>
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-site-text-tertiary"
            />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search"
              autoComplete="off"
              className={cn(
                "h-11 w-full rounded-[10px] border border-site-border bg-site-card pr-3 pl-10 text-base text-site-text placeholder:text-site-text-tertiary sm:h-10 sm:text-sm dark:border-white/8",
                focusRing,
              )}
            />
          </label>
          {/* The scroller clips, so py-1.5 leaves room for the focus ring and
              each chip's taller tap area. Below xl the row can overflow, so it
              fades out at the right edge to show it scrolls. */}
          <fieldset className="min-w-0 border-0 p-0 max-sm:col-span-2 max-sm:row-start-2">
            <legend className="sr-only">Filter by topic</legend>
            <div className="flex min-w-0 [scrollbar-width:none] gap-1.5 overflow-x-auto py-1.5 max-xl:mask-r-from-[calc(100%-3rem)] max-xl:pr-10 max-sm:-mx-4 max-sm:px-4 [&::-webkit-scrollbar]:hidden">
              <FilterChip
                label="All"
                count={allCount}
                active={!filters.topic && !filters.kind}
                onClick={() => pick({ topic: null, kind: null })}
              />
              {topics.map((g) => (
                <FilterChip
                  key={g}
                  label={GROUP_INFO[g].label}
                  count={topicCounts.get(g) ?? 0}
                  active={filters.topic === g}
                  onClick={() =>
                    pick({ topic: filters.topic === g ? null : g })
                  }
                />
              ))}
            </div>
          </fieldset>
          <div className="flex shrink-0 gap-2 max-sm:col-start-2 max-sm:row-start-1 sm:ml-auto">
            {allKinds.length > 1 && (
              <PillSelect
                label="Type"
                all="Any type"
                value={filters.kind}
                options={[
                  ...(hasShort ? (["short"] as const) : []),
                  ...allKinds,
                ].map((k) => ({
                  value: k,
                  // The longest option sets the menu's width.
                  label: k === "short" ? "Short" : kindLabel(k).many,
                  count: kindCounts.get(k) ?? 0,
                }))}
                onChange={(kind) => pick({ kind })}
              />
            )}
            {years.length > 0 && (
              <PillSelect
                label="Year"
                all="Any year"
                // No room on phones; a year from a link shows, to be cleared.
                className={cn(filters.year === null && "max-sm:hidden")}
                value={filters.year}
                options={years.map((y) => ({
                  value: y,
                  label: String(y),
                  count: yearCounts.get(y) ?? 0,
                }))}
                onChange={(year) => pick({ year })}
              />
            )}
          </div>
        </Container>
      </div>

      <Container className="px-4 pb-20 sm:px-8 sm:pb-24">
        <p
          aria-live="polite"
          className={cn(
            "pt-5.5 pb-5 font-mono text-xs text-site-text-tertiary",
            visible.length === 0 && "sr-only",
          )}
        >
          {summary}
        </p>

        {visible.length === 0 ? (
          <div className="max-w-130 pt-12 pb-6">
            <p className="font-display text-xl font-semibold text-site-text">
              {q ? `Nothing matches “${q}” yet.` : "Nothing matches that yet."}
            </p>
            <p className="mt-1.5 text-sm text-site-text-secondary">
              Try a broader word, or clear the filters.
            </p>
            <Button
              variant="outline-strong"
              onClick={() => setFilters(NO_FILTERS)}
              className="mt-4.5 h-10 px-4"
            >
              Clear search and filters
            </Button>
          </div>
        ) : filtered ? (
          <CardGrid items={ordered} showStar className="-mt-1" />
        ) : (
          groupForAll(visible).map((group, i) => {
            const more =
              group.id === "recommended"
                ? null
                : alsoCovers(resources, group.id, group.items.length);
            return (
              <section
                key={group.id}
                aria-labelledby={`group-${group.id}`}
                className={cn(i > 0 && "pt-7 sm:pt-8")}
              >
                <GroupHeading id={group.id} count={group.items.length} />
                <ResourceRows items={group.items} />
                {more && (
                  <Link
                    href={`/resources/topics/${group.id}`}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm py-3 font-mono text-xs text-site-text-secondary transition-colors hover:text-site-accent-text",
                      focusRing,
                    )}
                  >
                    {more}
                    <span aria-hidden>→</span>
                  </Link>
                )}
              </section>
            );
          })
        )}
        {filtered && (
          <p className="mt-8 text-sm text-site-text-secondary">
            Looking for something hands-on? See my own courses in{" "}
            <Link href="/learn" className={cn(textLink, focusRing)}>
              Learn
            </Link>
            .
          </p>
        )}
      </Container>
    </>
  );
}

const textLink =
  "rounded-sm font-medium text-site-accent-text transition-colors hover:text-site-text";

/** Reloaded or reached with Back: the browser puts the reader where they were. */
function isReturn(): boolean {
  const [nav] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  return nav?.type === "reload" || nav?.type === "back_forward";
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  // An empty chip stays so the row doesn't jump, but can't be picked
  // unless it's the active one.
  const empty = count === 0 && !active;
  return (
    <button
      type="button"
      disabled={empty}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative inline-flex min-h-8.5 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-xs whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 disabled:opacity-40",
        focusRing,
        active
          ? "border-site-accent bg-site-accent text-site-on-accent"
          : "border-site-border bg-site-card text-site-text-secondary enabled:hover:border-site-border-hover enabled:hover:text-site-text",
      )}
    >
      {label}
      {/* From xl the count is hidden so every topic fits without scrolling;
          the section headings show it too. */}
      <span className={cn("xl:sr-only", !active && "text-site-text-tertiary")}>
        {count}
      </span>
    </button>
  );
}

/**
 * A filter as a native select styled like the chips: "Any …", or one option
 * with its count. Options that would give nothing are disabled.
 */
function PillSelect<T extends string | number>({
  label,
  all,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  all: string;
  value: T | null;
  options: { value: T; label: string; count: number }[];
  onChange: (value: T | null) => void;
  className?: string;
}) {
  return (
    <label className={cn("relative shrink-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        aria-label={`Filter by ${label.toLowerCase()}`}
        value={value ?? ""}
        onChange={(e) =>
          onChange(
            options.find((o) => String(o.value) === e.target.value)?.value ??
              null,
          )
        }
        className={cn(
          "h-11 appearance-none rounded-full border py-0 pr-8 pl-3.5 font-mono text-xs transition-colors sm:h-8.5",
          focusRing,
          value !== null
            ? "border-site-accent bg-site-accent text-site-on-accent"
            : "border-site-border bg-site-card text-site-text-secondary hover:border-site-border-hover hover:text-site-text",
        )}
      >
        <option value="">{all}</option>
        {options.map((o) => (
          <option
            key={o.value}
            value={o.value}
            disabled={o.count === 0 && o.value !== value}
          >
            {o.label} ({o.count})
          </option>
        ))}
      </select>
      <ChevronDownIcon
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2",
          value !== null ? "text-site-on-accent" : "text-site-text-tertiary",
        )}
      />
    </label>
  );
}

function GroupHeading({
  id,
  count,
}: {
  id: "recommended" | TopicGroup;
  count: number;
}) {
  return (
    <h2
      id={`group-${id}`}
      className="flex items-center gap-2.5 py-2 font-mono text-xs font-medium tracking-[0.06em] text-site-text-secondary uppercase after:h-px after:flex-1 after:bg-site-border"
    >
      {id === "recommended" ? (
        <StarFilledIcon aria-hidden className="size-3 text-site-accent-text" />
      ) : (
        <span
          aria-hidden
          className={cn("size-1.75 rounded-full", hueOf(id).dot)}
        />
      )}
      <span>
        {id === "recommended" ? (
          "Recommended"
        ) : (
          <Link
            href={`/resources/topics/${id}`}
            className={cn(
              "-my-3.5 inline-block rounded-sm py-3.5 transition-colors hover:text-site-accent-text",
              focusRing,
            )}
          >
            {GROUP_INFO[id].heading}
          </Link>
        )}
        <span className="text-site-text-tertiary"> · {count}</span>
      </span>
    </h2>
  );
}
