"use client";

import { cn } from "@/lib/utils";
import { useCourseStatuses } from "./progress-provider";
import { ResourceCard } from "./resource-card";
import type { ResourceCardData } from "./resources";

/** Resource cards in two columns, each with the visitor's progress. */
export function CardGrid({
  items,
  showStar = false,
  className,
}: {
  items: ResourceCardData[];
  showStar?: boolean;
  className?: string;
}) {
  const statuses = useCourseStatuses();
  return (
    <ul
      className={cn(
        "grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2",
        className,
      )}
    >
      {items.map((r) => (
        <li key={r.slug} className={cn(r.posts.length > 0 && "md:col-span-2")}>
          <ResourceCard
            resource={r}
            status={statuses?.get(r.slug)}
            showStar={showStar}
          />
        </li>
      ))}
    </ul>
  );
}
