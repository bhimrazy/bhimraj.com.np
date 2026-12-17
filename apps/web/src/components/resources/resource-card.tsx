import { StarFilledIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { Fragment } from "react";
import { focusRing } from "@/components/surface";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { hueOf } from "./catalogue";
import type { CourseStatus } from "./course-progress";
import type { ResourceCardData } from "./resources";
import { GROUP_INFO } from "./taxonomy";

// Plate behind the cover and the phone tile. Only the side and bottom
// borders change on hover; the top edge keeps the topic colour.
const plate =
  "relative overflow-hidden border border-t-3 border-site-border bg-site-bg-secondary transition-colors group-hover/card:border-x-site-border-hover group-hover/card:border-b-site-border-hover dark:border-x-white/6 dark:border-b-white/6 dark:bg-site-card";

/**
 * A catalogue entry: a cover with the code and three labels, then the
 * title and summary. On phones it becomes a row with a small tile.
 */
export function ResourceCard({
  resource: r,
  status,
  showStar,
}: {
  resource: ResourceCardData;
  /** The visitor's progress, once loaded. */
  status?: CourseStatus;
  /** Marks recommended entries where no group heading says so. */
  showStar: boolean;
}) {
  const hue = hueOf(r.group);
  const topic = GROUP_INFO[r.group].label;
  const watched =
    status && status.watched > 0
      ? `${status.watched} of ${status.total} watched`
      : null;
  const share = status?.total ? status.watched / status.total : 0;

  return (
    <article className="group/card relative grid h-full grid-cols-[68px_minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto] content-start gap-x-3.5 rounded-xl py-3.5 has-[[data-card-link]:focus-visible]:outline-2 has-[[data-card-link]:focus-visible]:outline-offset-2 has-[[data-card-link]:focus-visible]:outline-site-accent sm:flex sm:flex-col sm:py-0 sm:has-[[data-card-link]:focus-visible]:outline-offset-6">
      <div
        aria-hidden
        className={cn(plate, hue.edge, "h-22 rounded-xl max-sm:hidden")}
      >
        <span className="absolute top-2 left-3.5 max-w-[62%] truncate font-mono text-xs text-site-text-secondary">
          {r.sourceLine}
        </span>
        <span className="absolute top-2 right-3.5 flex items-center gap-1.5 font-mono text-xs text-site-text-secondary">
          <span className={cn("size-1.75 rounded-full", hue.dot)} />
          {topic}
        </span>
        <span
          className={cn(
            "absolute inset-x-3.5 truncate font-display font-bold tracking-[-0.03em] text-site-text",
            r.cover.length > 9
              ? "top-7.5 text-[25px]/none"
              : "top-7 text-[28px]/none",
          )}
        >
          {r.cover}
        </span>
        <span className="absolute bottom-2 left-3.5 font-mono text-xs text-site-text-secondary">
          {watched ?? r.size}
        </span>
        {share > 0 && <ProgressBar share={share} />}
      </div>

      <div
        aria-hidden
        className={cn(
          plate,
          hue.edge,
          "row-span-3 flex size-17 items-end rounded-[10px] px-1.5 pb-1.75 sm:hidden",
        )}
      >
        <TileWord word={r.cover} />
        {share > 0 && <ProgressBar share={share} />}
      </div>

      <p
        aria-hidden
        className="col-start-2 flex justify-between gap-2.5 font-mono text-2xs text-site-text-secondary sm:hidden"
      >
        <span className="min-w-0 truncate">{r.sourceLine}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className={cn("size-1.75 rounded-full", hue.dot)} />
          {topic}
        </span>
      </p>
      <p className="sr-only">
        {[r.sourceLine, topic, watched ?? r.size].filter(Boolean).join(", ")}
      </p>

      <h3 className="col-start-2 mt-1 font-display text-[17px] leading-[1.3] font-semibold text-pretty text-site-text sm:mt-3">
        {showStar && r.recommended && (
          <>
            <StarFilledIcon
              aria-hidden
              className="mr-1.5 inline size-2.75 align-[-0.05em] text-site-accent-text"
            />
            <span className="sr-only">Recommended. </span>
          </>
        )}
        <TitleLink resource={r} />
        {r.earlierCount > 0 && (
          <span className="max-sm:hidden">
            {" "}
            <EarlierLink resource={r} />
          </span>
        )}
      </h3>

      <p className="col-start-2 mt-1 font-mono text-2xs text-site-text-tertiary sm:hidden">
        <span aria-hidden className={cn(watched && "text-site-accent-text")}>
          {watched ?? r.size}
        </span>
        {r.earlierCount > 0 && (
          <>
            <span aria-hidden> · </span>
            <EarlierLink resource={r} />
          </>
        )}
      </p>

      <p className="col-span-2 mt-2 line-clamp-2 text-[13.5px] leading-normal text-pretty text-site-text-secondary sm:mt-1.5 sm:line-clamp-3 sm:text-sm sm:leading-[1.55]">
        {r.tldr}
      </p>
    </article>
  );
}

function ProgressBar({ share }: { share: number }) {
  return (
    <span className="absolute inset-x-0 bottom-0 h-0.75 bg-site-border-hover">
      <span
        className="block h-full bg-site-accent"
        style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }}
      />
    </span>
  );
}

/**
 * Two-part codes stack ("CME" over "295"); the type steps down with the
 * longest line so every word fits the 68px tile.
 */
function TileWord({ word }: { word: string }) {
  const parts = word.split(" ");
  const longest = Math.max(...parts.map((p) => p.length));
  return (
    <span
      className={cn(
        "font-display font-bold tracking-[-0.02em] break-words text-site-text",
        longest <= 4
          ? "text-[17px]/[1.05]"
          : longest <= 6
            ? "text-[15px]/[1.05]"
            : longest <= 7
              ? "text-[13.5px]/[1.05]"
              : "text-[12.5px]/[1.05]",
      )}
    >
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 && <br />}
          {/* A soft break after each hyphen, for codes like "CS294-280". */}
          {part.split("-").map((piece, j) => (
            <Fragment key={piece}>
              {j > 0 && (
                <>
                  -<wbr />
                </>
              )}
              {piece}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

const linkClass =
  "transition-colors group-hover/card:text-site-accent-text focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl";

/** The title is the card's link; its ::after covers the whole card. */
function TitleLink({ resource: r }: { resource: ResourceCardData }) {
  const code =
    r.shortTitle !== r.title ? (
      <span className="sr-only">{`${r.cover}: `}</span>
    ) : null;
  const onClick = () =>
    capture("resource_opened", { slug: r.slug, kind: r.kind });
  if (r.hasPage) {
    return (
      <Link
        href={`/resources/${r.slug}`}
        onClick={onClick}
        data-card-link
        className={linkClass}
      >
        {code}
        {r.shortTitle}
      </Link>
    );
  }
  return (
    <a
      href={r.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      data-card-link
      className={linkClass}
    >
      {code}
      {r.shortTitle}
      {/* The no-break space keeps the arrow with the last word. */}
      <span aria-hidden className="text-[13px] text-site-accent-text">
        {"\u00a0↗"}
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** "+2 earlier", to the course page's edition switcher. */
function EarlierLink({ resource: r }: { resource: ResourceCardData }) {
  const text = `+${r.earlierCount} earlier`;
  const className =
    "relative z-10 -my-1 inline-block rounded-sm py-1 font-mono text-xs font-normal whitespace-nowrap text-site-text-tertiary underline decoration-site-border-hover underline-offset-3 max-sm:text-2xs";
  if (!r.hasPage) return <span className={className}>{text}</span>;
  return (
    <Link
      href={`/resources/${r.slug}#editions`}
      title={r.earlier ?? undefined}
      className={cn(
        className,
        "transition-colors hover:text-site-accent-text hover:decoration-current",
        focusRing,
      )}
    >
      {text}
      <span className="sr-only">{` editions of ${r.cover}`}</span>
    </Link>
  );
}
