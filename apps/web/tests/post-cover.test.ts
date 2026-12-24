import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  coverSources,
  PHONE_COVER_WIDTH,
  phoneCoverSrc,
  phoneCoverSrcSet,
} from "@/lib/post-cover";

const blogDir = new URL("../src/content/blog/", import.meta.url);
const publicDir = fileURLToPath(new URL("../public", import.meta.url));

const covers = readdirSync(blogDir)
  .filter((file) => file.endsWith(".mdx"))
  .flatMap((file) => {
    const source = readFileSync(new URL(file, blogDir), "utf8");
    const slug = file.replace(/\.mdx$/, "");
    return [...source.matchAll(/^(image|imageDark):\s*"([^"]+)"/gm)].map(
      ([, field, image]) => ({ slug, field, image }),
    );
  });

/** Width and height of an AVIF, from its `ispe` box. */
function avifSize(b: Buffer) {
  const at = b.indexOf("ispe");
  expect(at).toBeGreaterThan(0);
  return [b.readUInt32BE(at + 8), b.readUInt32BE(at + 12)];
}

describe("phone copies of post covers", () => {
  it("sit next to the cover as <name>-828.avif, whatever the cover's format", () => {
    expect(phoneCoverSrc("/blog/eda/event-driven-architecture.png")).toBe(
      "/blog/eda/event-driven-architecture-828.avif",
    );
    expect(phoneCoverSrc("/blog/unet/cover.avif")).toBe(
      "/blog/unet/cover-828.avif",
    );
  });

  it("only treat a dot in the file name as the extension", () => {
    expect(phoneCoverSrc("/blog/v1.2/cover")).toBe("/blog/v1.2/cover-828.avif");
  });

  it("offer phones the small copy first and the full cover for dense screens", () => {
    expect(phoneCoverSrcSet("/blog/eda/cover.png")).toBe(
      "/blog/eda/cover-828.avif 828w, /blog/eda/cover.png 1920w",
    );
  });

  it("declare the full cover's real width when it is known", () => {
    expect(phoneCoverSrcSet("/blog/a.png", 1200)).toBe(
      "/blog/a-828.avif 828w, /blog/a.png 1200w",
    );
  });

  it("finds the posts that have a cover, and a dark one", () => {
    expect(covers.length).toBeGreaterThanOrEqual(3);
    expect(covers.some((c) => c.field === "imageDark")).toBe(true);
  });

  it.each(covers)(
    "$slug ships a phone copy of its $field, 828 px wide",
    ({ image }) => {
      const file = readFileSync(`${publicDir}${phoneCoverSrc(image)}`);
      expect(avifSize(file)[0]).toBe(PHONE_COVER_WIDTH);
    },
  );
});

describe("light and dark covers", () => {
  it("give a cover without a dark version only the phone source", () => {
    expect(coverSources("/blog/a.png")).toEqual([
      { media: "(max-width: 767px)", srcSet: phoneCoverSrcSet("/blog/a.png") },
    ]);
  });

  it("show the other cover, phone copy included, when the OS is dark", () => {
    expect(coverSources("/blog/a.png", "/blog/a-dark.png")).toEqual([
      {
        media: "(max-width: 767px) and (prefers-color-scheme: dark)",
        srcSet: phoneCoverSrcSet("/blog/a-dark.png"),
      },
      { media: "(prefers-color-scheme: dark)", srcSet: "/blog/a-dark.png" },
      { media: "(max-width: 767px)", srcSet: phoneCoverSrcSet("/blog/a.png") },
    ]);
  });
});
