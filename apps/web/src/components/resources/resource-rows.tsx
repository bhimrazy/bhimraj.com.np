"use client";

import { cn } from "@/lib/utils";
import { shortSize } from "./catalogue";
import { type CourseStatus, watchedLabel } from "./course-progress";
import { useCourseStatuses } from "./progress-provider";
import type { ResourceCardData } from "./resources";
import { TitleLink } from "./title-link";

/** The full list: one compact row per entry, with the visitor's progress. */
export function ResourceRows({ items }: { items: ResourceCardData[] }) {
  const statuses = useCourseStatuses();
  return (
    <ul className="divide-y divide-site-border">
      {items.map((r) => (
        <ResourceRow key={r.slug} resource={r} status={statuses?.get(r.slug)} />
      ))}
    </ul>
  );
}

function ResourceRow({
  resource: r,
  status,
}: {
  resource: ResourceCardData;
  status?: CourseStatus;
}) {
  const watched = watchedLabel(status);
  const from = [r.source, r.term].filter(Boolean).join(" · ");
  return (
    <li className="group/entry relative grid gap-x-8 py-3 has-[[data-entry-link]:focus-visible]:outline-2 has-[[data-entry-link]:focus-visible]:-outline-offset-2 has-[[data-entry-link]:focus-visible]:outline-site-accent sm:min-h-15 sm:grid-cols-[minmax(0,1fr)_12.5rem] sm:items-center sm:py-2.5 lg:grid-cols-[minmax(0,1fr)_24.5rem]">
      <div className="min-w-0">
        <h3 className="font-display text-[15px] leading-snug font-semibold text-pretty text-site-text">
          <TitleLink resource={r} />
        </h3>
        <p className="mt-0.5 truncate text-[13px] text-site-text-secondary max-sm:hidden">
          {r.tldr}
        </p>
      </div>
      <p className="flex min-w-0 font-mono text-2xs text-site-text-tertiary max-sm:mt-1 sm:flex-col sm:gap-0.5 lg:flex-row lg:gap-8">
        <span className="max-sm:truncate lg:w-52 lg:shrink-0">{from}</span>
        <span
          className={cn(
            "shrink-0 max-sm:before:px-1.5 max-sm:before:text-site-text-tertiary max-sm:before:content-['·'] lg:flex-1 lg:text-right",
            watched && "text-site-accent-text",
          )}
        >
          {watched ?? shortSize(r)}
        </span>
      </p>
    </li>
  );
}
