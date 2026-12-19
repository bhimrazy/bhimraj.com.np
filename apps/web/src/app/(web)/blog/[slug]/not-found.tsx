import { ArrowLeftIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { postHref, sortedPosts } from "@/components/blog/posts";
import { Container } from "@/components/container";
import { formatDate } from "@/lib/utils";

export default function PostNotFound() {
  return (
    <main className="pt-32 pb-24">
      <Container>
        <div className="mx-auto max-w-measure">
          <p className="mb-3 font-mono text-[13px] font-medium tracking-[1.5px] text-site-accent-text uppercase">
            404
          </p>
          <h1 className="font-display text-4xl leading-tight font-bold tracking-tight text-balance text-site-text">
            This post doesn&apos;t exist
          </h1>
          <p className="mt-4 text-site-text-secondary">
            It may have moved, or the link has a typo. Here&apos;s what&apos;s
            on the blog instead.
          </p>

          <ul className="mt-10 divide-y divide-site-border border-y border-site-border">
            {sortedPosts.slice(0, 5).map((post) => (
              <li key={post._meta.path}>
                <Link
                  href={postHref(post)}
                  className="group block rounded-sm py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
                >
                  <span className="block font-display font-semibold text-site-text transition-colors group-hover:text-site-accent-text">
                    {post.title}
                  </span>
                  <span className="mt-1 block font-mono text-xs text-site-text-tertiary">
                    {formatDate(post.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/blog"
            className="group mt-8 inline-flex items-center gap-2 rounded-sm font-mono text-xs tracking-[1.5px] text-site-text-secondary uppercase transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-accent"
          >
            <ArrowLeftIcon className="size-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
            All writing
          </Link>
        </div>
      </Container>
    </main>
  );
}
