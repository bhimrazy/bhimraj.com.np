import { blog } from "@/config/blog";
import { siteConfig } from "@/config/site";

export type FeedPost = {
  title: string;
  description: string;
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  html: string;
  tags: string[];
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid post date in feed: ${dateString}`);
  }
  return date.toUTCString();
}

const KEPT_ATTRIBUTES = new Set([
  "href",
  "src",
  "alt",
  "title",
  "width",
  "height",
  "start",
  "open",
  "colSpan",
  "rowSpan",
]);

/** Drops what only the page's CSS and JS use: classes, code colours, ids. */
function plainTags(html: string): string {
  return html
    .replace(/<\/?span\b[^>]*>/g, "")
    .replace(/<([a-z][a-z0-9]*)(\s[^>]*)>/g, (_, tag, attributes) => {
      const kept = (attributes.match(/[\w-]+="[^"]*"/g) ?? []).filter(
        (a: string) => KEPT_ATTRIBUTES.has(a.slice(0, a.indexOf("="))),
      );
      return `<${[tag, ...kept].join(" ")}>`;
    });
}

/**
 * A post's HTML as a feed reader needs it. Heading permalinks, reference hover
 * previews, "back to text" arrows and the `<link>` tags React hoists mean
 * nothing outside the page, so they go. Readers resolve relative URLs against
 * their own origin, so every link and image gets its full address, including
 * links to a place in the same post.
 */
function readerHtml(html: string, baseUrl: string, postUrl: string): string {
  const onlyContent = html
    .replace(/<a class="heading-anchor"[^>]*><\/a>/g, "")
    .replace(/<span class="ref-(?:preview|backarrow)"[^>]*>[^<]*<\/span>/g, "")
    .replace(/\s*<a [^>]*data-footnote-backref[^>]*>[^<]*<\/a>/g, "")
    .replace(/<link\b[^>]*>/g, "");
  return plainTags(onlyContent)
    .replace(/\b(src|href)="\/(?!\/)/g, `$1="${baseUrl}/`)
    .replace(/\bhref="#/g, `href="${postUrl}#`);
}

/**
 * RSS 2.0 with full content in `content:encoded`, newest first, absolute
 * URLs.
 */
export function buildRssFeed(posts: FeedPost[]): string {
  const baseUrl = siteConfig.url.replace(/\/$/, "");
  const feedUrl = `${baseUrl}${blog.feed.path}`;

  const sorted = [...posts].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );

  const newest = Math.max(
    0,
    ...sorted.flatMap((p) =>
      [p.publishedAt, p.updatedAt]
        .filter((d): d is string => Boolean(d))
        .map((d) => new Date(d).getTime()),
    ),
  );
  const lastBuildDate =
    newest > 0 ? new Date(newest).toUTCString() : new Date().toUTCString();

  const items = sorted
    .map((post) => {
      const url = `${baseUrl}/blog/${post.slug}`;
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${toRfc822(post.publishedAt)}</pubDate>
      <description>${escapeXml(post.description)}</description>
      ${post.tags.map((tag) => `<category>${escapeXml(tag)}</category>`).join("\n      ")}
      <content:encoded><![CDATA[${readerHtml(post.html, baseUrl, url).replaceAll("]]>", "]]]]><![CDATA[>")}]]></content:encoded>
      <dc:creator>${escapeXml(siteConfig.author.name)}</dc:creator>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(blog.feed.title)}</title>
    <link>${baseUrl}${blog.url}</link>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(blog.feed.description)}</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <generator>bhimraj.com.np</generator>
${items}
  </channel>
</rss>
`;
}
