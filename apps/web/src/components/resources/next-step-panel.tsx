"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { focusRing, surface } from "@/components/surface";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { continueHref, type CourseStatus, inProgress } from "./course-progress";
import { PREVIEW_STEPS } from "./paths";
import { useCourseStatuses } from "./progress-provider";

export type PathSummary = {
  slug: string;
  title: string;
  /** Each step's code or title. */
  steps: string[];
  hours: string | null;
};

/**
 * The hero's right column: courses in progress from this browser, and the
 * learning paths. Progress loads after the first paint, so both states are
 * the same size: equal header rows, a list cell that always holds the paths
 * (hidden when Continue shows) and room for three Continue rows, and a footer
 * that reserves both sentences.
 */
export function NextStepPanel({ paths }: { paths: PathSummary[] }) {
  const statuses = useCourseStatuses();
  const continuing = statuses ? inProgress(statuses.values()) : [];
  const footer = continuing.length > 0 ? 1 : 0;
  const [tab, setTab] = useState("continue");

  // Path pages link back to #paths.
  useEffect(() => {
    if (window.location.hash === "#paths") setTab("paths");
  }, []);

  return (
    <section
      id="paths"
      aria-label="Your next step"
      className={cn(surface, "flex scroll-mt-2 flex-col px-4.5 pt-1 pb-3")}
    >
      {continuing.length > 0 ? (
        <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
          <div className="h-11.5 border-b border-site-border">
            <TabsList aria-label="Your next step" activateOnFocus>
              <TabsTab value="continue">Continue</TabsTab>
              <TabsTab value="paths">Start here</TabsTab>
            </TabsList>
          </div>
          <ListCell paths={paths}>
            <TabsPanel value="continue">
              <Rows>
                {continuing.map((s) => (
                  <ContinueRow key={s.slug} status={s} />
                ))}
              </Rows>
              {/* Fills the room left for a third course. */}
              {continuing.length < 3 && (
                <button
                  type="button"
                  onClick={() => setTab("paths")}
                  className={cn(
                    "mt-1.5 rounded-sm py-1 text-xs text-site-text-tertiary transition-colors hover:text-site-accent-text",
                    focusRing,
                  )}
                >
                  Or start a learning path →
                </button>
              )}
            </TabsPanel>
            <TabsPanel value="paths">
              <PathRows paths={paths} />
            </TabsPanel>
          </ListCell>
        </Tabs>
      ) : (
        <>
          <h2 className="flex h-11.5 items-center gap-2 border-b border-site-border font-display text-sm font-medium text-site-text">
            Start here
            <span className="font-mono text-2xs font-normal text-site-text-tertiary">
              {paths.length} learning {paths.length === 1 ? "path" : "paths"}
            </span>
          </h2>
          <ListCell paths={paths}>
            <PathRows paths={paths} />
          </ListCell>
        </>
      )}
      <div className="mt-auto grid border-t border-site-border pt-2.75 text-xs text-site-text-tertiary">
        {FOOTERS.map((text, i) => (
          <p
            key={text}
            aria-hidden={i !== footer}
            className={cn(
              "col-start-1 row-start-1",
              i !== footer && "invisible",
            )}
          >
            {text}
          </p>
        ))}
      </div>
    </section>
  );
}

const FOOTERS = [
  "Lectures you start show up here, saved in this browser.",
  "Saved in this browser, no account needed.",
];

/**
 * Stacks its children over an invisible copy of the path list and a
 * three-row spacer, so the cell is as tall as the larger of the two
 * whichever list shows.
 */
function ListCell({
  paths,
  children,
}: {
  paths: PathSummary[];
  children: ReactNode;
}) {
  return (
    <div className="grid *:col-start-1 *:row-start-1">
      <div aria-hidden inert className="invisible">
        <PathRows paths={paths} />
      </div>
      <div aria-hidden className="h-59" />
      <div>{children}</div>
    </div>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-site-border">{children}</ul>;
}

const row = cn(
  "group flex min-h-17.5 items-center gap-3.5 rounded-md py-2.25",
  focusRing,
);
const rowTitle =
  "font-display text-[15px] leading-[1.3] font-semibold text-site-text transition-colors group-hover:text-site-accent-text";

function ContinueRow({ status: s }: { status: CourseStatus }) {
  return (
    <li>
      <Link href={continueHref(s)} className={cn(row, "h-19.5")}>
        <span
          aria-hidden
          className="relative h-12.5 w-22 shrink-0 overflow-hidden rounded-lg bg-site-bg-tertiary"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail CDN; next/image adds nothing with images unoptimized */}
          <img
            src={`https://i.ytimg.com/vi/${s.current.id}/mqdefault.jpg`}
            alt=""
            width={320}
            height={180}
            className="absolute inset-0 size-full object-cover"
          />
          <span className="absolute inset-x-0 bottom-0 h-0.75 bg-site-bg/60">
            <span
              className="block h-full bg-site-accent"
              style={{ width: `${Math.round((s.watched / s.total) * 100)}%` }}
            />
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.75">
          <span className={cn(rowTitle, "line-clamp-2")}>
            {s.current.title}
          </span>
          <span className="font-mono text-2xs text-site-text-tertiary">
            {s.code} · {s.watched} of {s.total} watched
          </span>
        </span>
        <span
          aria-hidden
          className="text-sm text-site-accent-text opacity-70 transition-opacity group-hover:opacity-100"
        >
          →
        </span>
      </Link>
    </li>
  );
}

function PathRows({ paths }: { paths: PathSummary[] }) {
  return (
    <Rows>
      {paths.map((path) => (
        <li key={path.slug}>
          <Link href={`/resources/paths/${path.slug}`} className={row}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.75">
              <span className={rowTitle}>{path.title}</span>
              <span className="flex flex-wrap gap-x-1.5 gap-y-0.5 font-mono text-2xs text-site-text-secondary">
                {path.steps.slice(0, PREVIEW_STEPS).map((step, i) => (
                  <span key={step} className="flex gap-1.5">
                    {i > 0 && (
                      <span aria-hidden className="text-site-text-tertiary">
                        →
                      </span>
                    )}
                    {step}
                  </span>
                ))}
                {path.steps.length > PREVIEW_STEPS && (
                  <span className="text-site-text-tertiary">
                    +{path.steps.length - PREVIEW_STEPS} more
                  </span>
                )}
              </span>
            </span>
            {path.hours && (
              <span className="shrink-0 font-mono text-2xs text-site-text-tertiary">
                {path.hours}
              </span>
            )}
          </Link>
        </li>
      ))}
    </Rows>
  );
}
