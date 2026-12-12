import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const projectsDir = new URL("../src/content/projects/", import.meta.url);
const publicDir = new URL("../public", import.meta.url);

const covers = readdirSync(projectsDir)
  .filter((file) => file.endsWith(".md"))
  .flatMap((file) => {
    const source = readFileSync(new URL(file, projectsDir), "utf8");
    const image = source.match(/^image:\s*"([^"]+)"/m)?.[1];
    return image ? [{ slug: file.replace(/\.md$/, ""), image }] : [];
  });

// The hero uses `image`; the share card reads the JPEG beside it by slug.
describe("project covers", () => {
  it.each(covers)(
    "$slug has a WebP hero and a JPEG for the share card",
    ({ slug, image }) => {
      expect(image).toBe(`/projects/${slug}/cover.webp`);
      expect(existsSync(`${publicDir.pathname}${image}`)).toBe(true);
      expect(
        existsSync(`${publicDir.pathname}/projects/${slug}/cover.jpg`),
      ).toBe(true);
    },
  );
});
