import { ArrowLeftIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { postHref, sortedPosts } from "@/components/blog/posts";
import { Container } from "@/components/container";
import { formatDate } from "@/lib/utils";

export default function PostNotFound() {
  return (
    <main className="pt-32 pb-24">
      <Container>
        <div className="max-w-measure mx-auto">
          <p className="text-site-accent-text mb-3 font-mono text-[13px] font-medium tracking-[1.5px] uppercase">
            404
          </p>
          <h1 className="font-display text-site-text text-4xl leading-tight font-bold tracking-tight text-balance">
            This post doesn&apos;t exist
          </h1>
          <p className="text-site-text-secondary mt-4">
            It may have moved, or the link has a typo. Here&apos;s what&apos;s
            on the blog instead.
          </p>

          <ul className="divide-site-border border-site-border mt-10 divide-y border-y">
            {sortedPosts.slice(0, 5).map((post) => (
              <li key={post._meta.path}>
                <Link
                  href={postHref(post)}
                  className="group focus-visible:outline-site-accent block rounded-sm py-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span className="font-display text-site-text group-hover:text-site-accent-text block font-semibold transition-colors">
                    {post.title}
                  </span>
                  <span className="text-site-text-tertiary mt-1 block font-mono text-xs">
                    {formatDate(post.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/blog"
            className="group text-site-text-secondary hover:text-site-accent-text focus-visible:outline-site-accent mt-8 inline-flex items-center gap-2 rounded-sm font-mono text-xs tracking-[1.5px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeftIcon className="size-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
            All writing
          </Link>
        </div>
      </Container>
    </main>
  );
}
