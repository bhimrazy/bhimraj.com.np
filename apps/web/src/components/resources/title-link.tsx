import Link from "next/link";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { ResourceCardData } from "./resources";

const linkClass =
  "transition-colors group-hover/entry:text-site-accent-text focus-visible:outline-none after:absolute after:inset-0";

/**
 * The title is the entry's only link; its ::after covers the whole card or
 * row, which needs `relative` and `group/entry`.
 */
export function TitleLink({
  resource: r,
  className,
}: {
  resource: ResourceCardData;
  /** The corners of the covered area, for example. */
  className?: string;
}) {
  const onClick = () =>
    capture("resource_opened", { slug: r.slug, kind: r.kind });
  const arrow = "text-sm text-site-accent-text";
  if (r.hasPage) {
    return (
      <Link
        href={`/resources/${r.slug}`}
        onClick={onClick}
        data-entry-link
        className={cn(linkClass, className)}
      >
        {r.title}
        {/* The no-break space keeps the arrow with the last word. */}
        <span
          aria-hidden
          className={cn(
            arrow,
            "ml-1 inline-block transition-transform group-hover/entry:translate-x-0.5",
          )}
        >
          {"\u00a0→"}
        </span>
      </Link>
    );
  }
  return (
    <a
      href={r.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      data-entry-link
      className={cn(linkClass, className)}
    >
      {r.title}
      <span aria-hidden className={cn(arrow, "ml-1")}>
        {"\u00a0↗"}
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
