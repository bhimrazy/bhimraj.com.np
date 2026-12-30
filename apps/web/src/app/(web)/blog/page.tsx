import type { Metadata } from "next";
import BlogSection from "@/components/blog/blog-section";
import { sortedPosts } from "@/components/blog/posts";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/section-heading";
import { focusRing } from "@/components/surface";
import { blog } from "@/config/blog";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({
  title: blog.title,
  description: blog.description,
  path: "/blog",
  keywords: [
    "machine learning",
    "PyTorch",
    "UNet",
    "software architecture",
    "event-driven architecture",
  ],
  ownCard: true,
});

const years = sortedPosts.map((p) => new Date(p.publishedAt).getUTCFullYear());
const span =
  years.length > 0
    ? [Math.min(...years), Math.max(...years)]
        .filter((y, i, all) => all.indexOf(y) === i)
        .join("–")
    : null;

export default function Blog() {
  return (
    <main className="pt-28 pb-24 sm:pt-32">
      <Container className="px-4 sm:px-8">
        <div className="mb-12 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
          <PageHeader
            eyebrow="Blog"
            title="Writing & thinking"
            description="Technical deep-dives on architecture, ML, open source, and building in the open."
          />
          {sortedPosts.length > 0 && (
            <p className="font-mono text-xs text-site-text-tertiary md:text-right">
              {sortedPosts.length}{" "}
              {sortedPosts.length === 1 ? "article" : "articles"}
              {span && <> · {span}</>} ·{" "}
              <a
                href={blog.feed.path}
                className={cn(
                  "rounded-sm text-site-text-secondary underline underline-offset-4 transition-colors hover:text-site-accent-text",
                  focusRing,
                )}
              >
                RSS feed
              </a>
            </p>
          )}
        </div>

        <BlogSection />
      </Container>
    </main>
  );
}
