import { StarFilledIcon, VideoIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { Chip } from "@/components/chip";
import { focusRing, surface } from "@/components/surface";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { hueOf } from "./catalogue";
import type { CourseStatus } from "./course-progress";
import type { ResourceCardData } from "./resources";
import { STATUS_LABELS, TOPIC_LABELS } from "./taxonomy";

/** A dot grid, as on a cutting mat. */
const dots =
  "bg-[radial-gradient(circle_at_1px_1px,var(--site-border-hover)_1px,transparent_1.2px)] bg-size-[14px_14px]";

/**
 * A catalogue entry: source and term, the title, who teaches it, a summary
 * and its topics, on a dotted card.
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
  const posts = r.posts.length > 0;
  const watched =
    status && status.watched > 0
      ? `${status.watched} of ${status.total} watched`
      : null;
  const share = status?.total ? status.watched / status.total : 0;

  const meta = (
    <p className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-2xs text-site-text-tertiary">
      <span className="text-site-text-secondary">{r.source}</span>
      {r.term && (
        <>
          <span aria-hidden>·</span>
          <span>{r.term}</span>
        </>
      )}
      <SizeChips
        resource={r}
        watched={watched}
        className="ml-auto max-sm:hidden"
      />
    </p>
  );

  return (
    <article
      className={cn(
        surface,
        "group/card flex h-full flex-col transition-colors hover:border-site-border-hover has-[[data-card-link]:focus-visible]:outline-2 has-[[data-card-link]:focus-visible]:outline-offset-2 has-[[data-card-link]:focus-visible]:outline-site-accent dark:hover:border-white/10",
        "p-5 sm:p-6",
        posts && "gap-6 md:flex-row md:gap-8",
      )}
    >
      {/* The dots fade out before the summary, so the text stays plain. */}
      <div
        aria-hidden
        className={cn(
          dots,
          "pointer-events-none absolute inset-0 mask-b-from-0% mask-b-to-70% opacity-80",
        )}
      />

      <div
        className={cn("relative flex flex-1 flex-col", posts && "md:max-w-sm")}
      >
        {meta}

        <h3 className="mt-3 font-display text-lg leading-snug font-semibold tracking-tight text-pretty text-site-text">
          {showStar && r.recommended && (
            <>
              <StarFilledIcon
                aria-hidden
                className="mr-1.5 inline size-3 align-[-0.05em] text-site-accent-text"
              />
              <span className="sr-only">Recommended. </span>
            </>
          )}
          <TitleLink resource={r} />
        </h3>
        {r.people.length > 0 && (
          <p className="mt-1 text-xs text-site-text-tertiary">
            {formatPeople(r.people)}
          </p>
        )}

        <p className="mt-3 line-clamp-3 max-w-[68ch] text-sm leading-relaxed text-pretty text-site-text-secondary">
          {r.tldr}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-5">
          <ul className="flex flex-wrap gap-1.5">
            {r.topics.map((topic, i) => (
              <li key={topic}>
                <Chip tone="neutral" className="gap-1.5">
                  {i === 0 && (
                    <span
                      aria-hidden
                      className={cn("size-1.5 rounded-full", hue.dot)}
                    />
                  )}
                  {TOPIC_LABELS[topic]}
                </Chip>
              </li>
            ))}
          </ul>
          {r.earlierCount > 0 && <EarlierLink resource={r} />}
          <SizeChips
            resource={r}
            watched={watched}
            className="ml-auto sm:hidden"
          />
        </div>
      </div>

      {posts && <PostList resource={r} />}

      {share > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-0.75 bg-site-border-hover">
          <span
            className="block h-full bg-site-accent"
            style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }}
          />
        </span>
      )}
    </article>
  );
}

const postDate = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** A blog's posts to start with, beside the card; each links out itself. */
function PostList({ resource: r }: { resource: ResourceCardData }) {
  return (
    <div className="relative z-10 flex-1 border-t border-site-border pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-8 dark:border-white/5">
      <p className="mb-3 font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
        Start with
      </p>
      <ol className="flex flex-col divide-y divide-site-border dark:divide-white/5">
        {r.posts.map((post) => (
          <li key={post.url} className="py-3 first:pt-0 last:pb-0">
            <a
              href={post.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                capture("resource_opened", { slug: r.slug, kind: r.kind })
              }
              className={cn("group/post block rounded-sm", focusRing)}
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="text-sm leading-snug font-medium text-pretty text-site-text transition-colors group-hover/post:text-site-accent-text">
                  {post.title}
                  <span aria-hidden className="ml-1 text-site-accent-text">
                    ↗
                  </span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </span>
                {/* Not <time>: search engines may take any <time> as this page's date. */}
                <span className="shrink-0 font-mono text-2xs text-site-text-tertiary">
                  {postDate.format(new Date(post.date))}
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-pretty text-site-text-secondary">
                {post.tldr}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Lectures and hours (or progress), else "Book" or "Course site"; and a status. */
function SizeChips({
  resource: r,
  watched,
  className,
}: {
  resource: ResourceCardData;
  watched: string | null;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-1.5 font-mono", className)}>
      <Chip
        tone="neutral"
        className={cn("gap-1", watched && "text-site-accent-text")}
      >
        {r.video && <VideoIcon aria-hidden className="size-3" />}
        {watched ?? (r.video && r.lectureCount === 0 ? "Video" : r.size)}
      </Chip>
      {r.status && <Chip>{STATUS_LABELS[r.status]}</Chip>}
    </span>
  );
}

const linkClass =
  "transition-colors group-hover/card:text-site-accent-text focus-visible:outline-none after:absolute after:inset-0 after:rounded-2xl";

/** The title is the card's link; its ::after covers the whole card. */
function TitleLink({ resource: r }: { resource: ResourceCardData }) {
  const onClick = () =>
    capture("resource_opened", { slug: r.slug, kind: r.kind });
  const arrow = "text-sm text-site-accent-text";
  if (r.hasPage) {
    return (
      <Link
        href={`/resources/${r.slug}`}
        onClick={onClick}
        data-card-link
        className={linkClass}
      >
        {r.title}
        {/* The no-break space keeps the arrow with the last word. */}
        <span
          aria-hidden
          className={cn(
            arrow,
            "ml-1 inline-block transition-transform group-hover/card:translate-x-0.5",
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
      data-card-link
      className={linkClass}
    >
      {r.title}
      <span aria-hidden className={cn(arrow, "ml-1")}>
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
    "relative z-10 -my-1 inline-block rounded-sm py-1 font-mono text-2xs whitespace-nowrap text-site-text-tertiary underline decoration-site-border-hover underline-offset-3";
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

/** Long author lists (books) collapse to the first two. */
function formatPeople(people: string[]): string {
  if (people.length <= 3) return people.join(", ");
  return `${people.slice(0, 2).join(", ")} and ${people.length - 2} others`;
}
