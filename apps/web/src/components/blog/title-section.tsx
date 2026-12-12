import { ArrowLeftIcon } from "@radix-ui/react-icons";
import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn, formatDate } from "@/lib/utils";
import { type BlogPost, tagLabel, wasUpdated } from "./posts";

export default function TitleSection({ blog }: { blog: BlogPost }) {
  const updated = wasUpdated(blog) ? blog.updatedAt : null;

  return (
    <header className="mb-10 sm:mb-12">
      <Link
        href="/blog"
        className="group -mt-3.5 mb-6.5 inline-flex items-center gap-2 rounded-sm py-3.5 font-mono text-xs tracking-[1.5px] text-site-text-secondary uppercase transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-accent"
      >
        <ArrowLeftIcon className="size-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
        All writing
      </Link>

      {blog.tags.length > 0 && (
        <p className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-2xs font-medium tracking-[1.5px] text-site-accent-text uppercase">
          {blog.tags.slice(0, 3).map((tag, i) => (
            <span
              key={tag}
              className={cn(
                "inline-flex items-center gap-2",
                // Keep the kicker to one line on phones.
                i > 0 && "hidden sm:inline-flex",
              )}
            >
              {i > 0 && (
                <span aria-hidden className="text-site-text-tertiary">
                  /
                </span>
              )}
              {tagLabel(tag)}
            </span>
          ))}
        </p>
      )}

      {/* The title runs to the column edge, like the cover; the dek keeps the reading measure. */}
      <h1 className="font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl sm:leading-[1.05]">
        {blog.title}
      </h1>

      {blog.dek && (
        <p className="mt-5 max-w-measure font-display text-xl leading-snug tracking-tight text-pretty text-site-text-secondary sm:text-2xl">
          {blog.dek}
        </p>
      )}

      <div className="mt-8 flex items-center gap-3 border-y border-site-border py-4">
        <Image
          src={siteConfig.author.avatar}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-full object-cover ring-1 ring-site-border"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <a
            href={siteConfig.links.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit rounded-sm text-sm font-medium text-site-text transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
          >
            {siteConfig.author.name}
          </a>
          {/* Stacks on phones so a wrapped line never ends on a separator. */}
          <p className="flex flex-col font-mono text-xs text-site-text-secondary sm:flex-row sm:items-center sm:gap-2">
            <span>
              Published{" "}
              <time dateTime={blog.publishedAt}>
                {formatDate(blog.publishedAt)}
              </time>
              <span aria-hidden> · </span>
              {blog.readingTime}
            </span>
            {updated && (
              <span>
                <span aria-hidden className="hidden sm:inline">
                  ·{" "}
                </span>
                Updated <time dateTime={updated}>{formatDate(updated)}</time>
              </span>
            )}
          </p>
        </div>
      </div>
    </header>
  );
}
