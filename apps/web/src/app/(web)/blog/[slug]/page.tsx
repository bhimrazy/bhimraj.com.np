import { MDXContent } from "@content-collections/mdx/react";
import { allBlogPosts } from "content-collections";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Comments from "@/components/blog/comments";
import MobileToc from "@/components/blog/mobile-toc";
import { PostCover } from "@/components/blog/post-cover";
import PostEnd from "@/components/blog/post-end";
import { getPost } from "@/components/blog/posts";
import ReadingProgress from "@/components/blog/reading-progress";
import ReferenceBehavior from "@/components/blog/reference-behavior";
import ShareSidebar from "@/components/blog/share-sidebar";
import SponsorCard from "@/components/blog/sponsor-card";
import TitleSection from "@/components/blog/title-section";
import Toc from "@/components/blog/toc";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { mdxComponents } from "@/components/mdx/mdx-components";
import { ads } from "@/config/ads";
import { siteConfig } from "@/config/site";
import {
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = allBlogPosts.find((p) => p._meta.path === slug);
  if (!post) notFound();

  const blogURL = `/blog/${post._meta.path}`;
  const description = post.seoDescription ?? post.description;
  const title = post.seoTitle ?? post.title;

  return {
    title,
    description,
    alternates: { canonical: blogURL },
    keywords: post.tags,
    openGraph: {
      title,
      description,
      url: blogURL,
      siteName: siteConfig.author.name,
      authors: siteConfig.author.name,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      type: "article",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: siteConfig.author.handle,
      site: siteConfig.author.handle,
    },
    robots: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export function generateStaticParams() {
  return allBlogPosts.map((post) => ({ slug: post._meta.path }));
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const postUrl = `${siteConfig.url}/blog/${post._meta.path}`;
  const showCover = Boolean(post.image) && !post.coverInBody;

  return (
    <main id="top" className="pt-28 pb-24 sm:pt-32">
      <JsonLd
        data={[
          buildBlogPostingJsonLd({
            title: post.title,
            description: post.description,
            slug: post._meta.path,
            publishedAt: post.publishedAt,
            updatedAt: post.updatedAt,
            tags: post.tags,
            image: post.image,
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path: `/blog/${post._meta.path}` },
          ]),
        ]}
      />
      <ReadingProgress targetId="post-body" />
      <ReferenceBehavior />

      <Container className="px-4 sm:px-8">
        {/* Wide screens: TOC rail | article | share rail. The side rails are
            equal so the article column sits on the page's centre. Header,
            text and blocks all fill the column, so they share both edges. */}
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,var(--container-measure))_minmax(0,1fr)] xl:gap-12">
          <aside className="hidden xl:block">
            <div className="sticky top-28 ml-auto max-w-52">
              <Toc items={post.toc} />
              {ads[0]?.enabled && <SponsorCard ad={ads[0]} />}
            </div>
          </aside>

          <article className="mx-auto max-w-measure min-w-0 xl:mx-0">
            <TitleSection blog={post} />

            {showCover && (
              <figure className="mb-12 overflow-hidden rounded-xl border border-site-border dark:border-white/6">
                <PostCover
                  post={post}
                  alt={post.title}
                  width={post.coverSize?.width ?? 1920}
                  height={post.coverSize?.height ?? 1080}
                  loading="eager"
                  fetchPriority="high"
                  sizes="(min-width: 768px) 640px, 100vw"
                  className="h-auto w-full"
                />
              </figure>
            )}

            <MobileToc items={post.toc} className="xl:hidden" />

            <div
              id="post-body"
              data-reading
              className="article-prose prose max-w-none"
            >
              <MDXContent code={post.mdx} components={mdxComponents} />
            </div>

            <PostEnd post={post} url={postUrl} />
            <Comments />
          </article>

          <aside className="hidden xl:block">
            <div className="sticky top-28 w-fit">
              <ShareSidebar title={post.title} url={postUrl} />
            </div>
          </aside>
        </div>
      </Container>
    </main>
  );
}
