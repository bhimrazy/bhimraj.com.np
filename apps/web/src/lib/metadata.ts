import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

/**
 * Metadata for a top-level page. A page's `openGraph`/`twitter` replace the
 * root ones wholesale, image included, so each is spelled out here. Pass
 * `ownCard` when the segment has its own `opengraph-image`: any `images`
 * key here would override it. `noindex` keeps a page that is public but not
 * ready (a draft course) out of search results; crawlers must still be able
 * to fetch it to see that, so robots.ts stays open.
 */
export function pageMetadata({
  title,
  description,
  path,
  keywords,
  ownCard = false,
  noindex = false,
  type = "website",
}: {
  title: string;
  description: string;
  path: `/${string}`;
  keywords?: string[];
  ownCard?: boolean;
  noindex?: boolean;
  /** Open Graph type: "article" for a single piece of writing, such as a lesson. */
  type?: "website" | "article";
}): Metadata {
  const images = ownCard
    ? {}
    : {
        images: [
          {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: siteConfig.name,
            type: "image/png",
          },
        ],
      };
  const socialTitle = `${title} · ${siteConfig.author.name}`;
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    ...(noindex && { robots: { index: false, follow: true } }),
    openGraph: {
      type,
      locale: "en_US",
      url: path,
      title: socialTitle,
      description,
      siteName: siteConfig.name,
      ...images,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      site: siteConfig.author.handle,
      creator: siteConfig.author.handle,
      ...images,
    },
  };
}
