import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { postMeta } from "@/components/blog/post-meta";
import {
  CHAPTERS,
  FEWER_WAYS_IN,
  FIXES,
  HABITS,
  TRY_IT,
} from "@/components/mdx/security/guide-data";

const post = readFileSync(
  new URL(
    "../src/content/blog/developer-security-field-guide.mdx",
    import.meta.url,
  ),
  "utf8",
);
// Strip frontmatter; content-collections passes the body only.
const body = post.replace(/^---[\s\S]*?---\n/, "");
const ids = new Set(postMeta(body, "").toc.map((t) => `#${t.id}`));

describe("Security guide fix list", () => {
  it("matches the post's levelled headings, in order", () => {
    const tagged = [
      ...body.matchAll(/<Level of="([a-z-]+)" \/>\s+### (.+)/g),
    ].map(([, level, title]) => ({ level, title }));
    expect(tagged).toEqual(FIXES.map(({ level, title }) => ({ level, title })));
  });

  it("links only to headings that exist", () => {
    const hrefs = [
      ...CHAPTERS.map((c) => c.href),
      ...FIXES.map((f) => f.href),
      ...HABITS.flatMap((h) => h.fixes.map((f) => f.href)),
      ...FEWER_WAYS_IN.map((f) => f.href),
      ...TRY_IT.first.map((s) => s.href),
      ...TRY_IT.next.map((s) => s.href),
    ];
    for (const href of hrefs) expect(ids).toContain(href);
  });
});
