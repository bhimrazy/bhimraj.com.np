import Link from "next/link";
import { postHref, sortedPosts } from "@/components/blog/posts";
import { ArrowLink } from "@/components/section-heading";
import { surface } from "@/components/surface";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ColumnTitle } from "./column-title";

const latestPosts = sortedPosts.slice(0, 3);

/** Latest posts as a dated list — one column of the Writing & research pair. */
export default function BlogPreview() {
  return (
    <div className="flex flex-col">
      <ColumnTitle
        title="From the blog"
        action={<ArrowLink href="/blog">All posts</ArrowLink>}
      />

      <ol
        className={cn(
          surface,
          "flex-1 divide-y divide-site-border/60 dark:divide-white/5",
        )}
      >
        {latestPosts.map((post) => (
          <li key={post._meta.path}>
            <Link
              href={postHref(post)}
              className="group hover:bg-site-bg-secondary/70 focus-visible:outline-site-accent flex gap-5 px-6 py-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-7 dark:hover:bg-white/3"
            >
              <time
                dateTime={post.publishedAt}
                className="text-site-text-secondary hidden w-24 shrink-0 pt-0.5 font-mono text-[12px] sm:block"
              >
                {formatShortDate(post.publishedAt)}
              </time>
              <div className="min-w-0 flex-1">
                <h4 className="font-display text-site-text group-hover:text-site-accent-text text-base leading-snug font-semibold text-pretty transition-colors">
                  {post.title}
                </h4>
                <p className="text-site-text-secondary mt-1.5 line-clamp-2 text-sm leading-relaxed">
                  {post.description}
                </p>
                <p className="text-2xs text-site-text-tertiary mt-2.5 flex flex-wrap items-center gap-x-2 font-mono">
                  <time dateTime={post.publishedAt} className="sm:hidden">
                    {formatShortDate(post.publishedAt)}
                  </time>
                  <span aria-hidden className="sm:hidden">
                    ·
                  </span>
                  <span>{post.readingTime}</span>
                  {post.tags?.slice(0, 2).map((tag: string) => (
                    <span key={tag} className="text-site-accent-text">
                      #{tag.replace(/\s+/g, "-")}
                    </span>
                  ))}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
