import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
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
    const image = source.match(/^image:\s*"([^"]+)"/m)?.[1];
    return image ? [{ slug: file.replace(/\.mdx$/, ""), image }] : [];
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

  it("finds the posts that have a cover", () => {
    expect(covers.length).toBeGreaterThanOrEqual(2);
  });

  it.each(covers)("$slug ships its phone copy, 828 px wide", ({ image }) => {
    const file = readFileSync(`${publicDir}${phoneCoverSrc(image)}`);
    expect(avifSize(file)[0]).toBe(PHONE_COVER_WIDTH);
  });
});
