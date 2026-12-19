"use client";

import Link from "next/link";
import { focusRing, surface } from "@/components/surface";
import { cn } from "@/lib/utils";
import { type CourseStatus, continueHref, inProgress } from "./course-progress";
import { useCourseStatuses } from "./progress-provider";
import { dotted } from "./resource-card";

/**
 * The hero's right column: courses in progress from this browser. The list
 * keeps room for three rows, so the box keeps its size when progress loads.
 */
export function ContinuePanel() {
  const statuses = useCourseStatuses();
  const continuing = statuses ? inProgress(statuses.values()) : [];

  return (
    <section
      aria-labelledby="continue-heading"
      className={cn(surface, "flex flex-col p-5 lg:self-stretch")}
    >
      <h2
        id="continue-heading"
        className="font-mono text-2xs font-medium tracking-[0.08em] text-site-text-secondary uppercase"
      >
        Continue
        <span className="font-normal text-site-text-tertiary">
          {" "}
          · saved in this browser
        </span>
      </h2>
      {continuing.length > 0 ? (
        <div className="mt-1.5 flex flex-1 flex-col">
          <ul className="divide-y divide-site-border max-lg:min-h-57">
            {continuing.map((s) => (
              <ContinueRow key={s.slug} status={s} />
            ))}
          </ul>
          <p className="mt-auto border-t border-site-border pt-3 text-sm text-site-text-secondary">
            Saved in this browser, no account needed.
          </p>
        </div>
      ) : (
        <div className="mt-1.5 flex flex-1 flex-col">
          {/* Three faint rows in the shape of real ones, so the panel keeps
              its size and shows what will appear here. */}
          <ul aria-hidden className="divide-y divide-site-border">
            {["w-3/5", "w-1/2", "w-[55%]"].map((w) => (
              <li
                key={w}
                className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 py-2.5"
              >
                <span
                  className={cn(
                    dotted,
                    "h-14 rounded-lg border border-dashed border-site-border dark:border-white/10",
                  )}
                />
                <span className="flex flex-col gap-2">
                  <span
                    className={cn("h-2.5 rounded-full bg-site-border", w)}
                  />
                  <span className="h-2 w-2/5 rounded-full bg-site-border" />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-auto border-t border-site-border pt-3 text-sm text-pretty text-site-text-secondary">
            Lectures you start show up here.{" "}
            <a
              href="#start-here"
              className={cn(
                "rounded-sm font-medium text-site-accent-text hover:underline",
                focusRing,
              )}
            >
              Pick a learning path ↓
            </a>
          </p>
        </div>
      )}
    </section>
  );
}

function ContinueRow({ status: s }: { status: CourseStatus }) {
  const share = s.total ? s.watched / s.total : 0;
  return (
    <li>
      <Link
        href={continueHref(s)}
        className={cn(
          "group grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 rounded-md py-2.5",
          focusRing,
        )}
      >
        <span
          aria-hidden
          className={cn(
            dotted,
            "relative h-14 overflow-hidden rounded-lg border border-site-border transition-colors group-hover:border-site-border-hover dark:border-white/6",
          )}
        >
          <span className="absolute bottom-2.5 left-2.5 truncate font-display text-base/none font-bold tracking-[-0.02em] text-site-text">
            {s.code}
          </span>
          <span className="absolute inset-x-0 bottom-0 h-0.75 bg-site-border-hover">
            <span
              className="block h-full bg-site-accent"
              style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }}
            />
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 font-display text-[15px] leading-[1.3] font-semibold text-site-text transition-colors group-hover:text-site-accent-text">
            {s.current.title}
          </span>
          <span className="font-mono text-2xs text-site-text-tertiary">
            {s.code} · {s.watched} of {s.total} watched
          </span>
        </span>
      </Link>
    </li>
  );
}
