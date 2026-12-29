import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectsDir = new URL("../src/content/projects/", import.meta.url);
const publicDir = fileURLToPath(new URL("../public", import.meta.url));

const covers = readdirSync(projectsDir)
  .filter((file) => file.endsWith(".md"))
  .flatMap((file) => {
    const source = readFileSync(new URL(file, projectsDir), "utf8");
    const line = source.match(/^image:.*$/m)?.[0];
    return line ? [{ slug: file.replace(/\.md$/, ""), line }] : [];
  });

/** Size of a lossy WebP, from its VP8 frame header. */
function webpSize(b: Buffer) {
  expect(b.toString("ascii", 8, 16)).toBe("WEBPVP8 ");
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

/** Size of a JPEG, from its start-of-frame marker (SOF0–SOF15). */
function jpegSize(b: Buffer) {
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSof) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error("no JPEG frame header");
}

// ProjectHero sizes the cover as 1600×900; og.tsx draws cover.jpg at 1200×675.
describe("project covers", () => {
  it("finds the projects that have one", () => {
    expect(covers.length).toBeGreaterThanOrEqual(3);
  });

  it.each(covers)(
    "$slug has a 1600×900 WebP and a 1200×675 JPEG",
    ({ slug, line }) => {
      expect(line).toBe(`image: "/projects/${slug}/cover.webp"`);
      const dir = `${publicDir}/projects/${slug}`;
      expect(webpSize(readFileSync(`${dir}/cover.webp`))).toEqual([1600, 900]);
      expect(jpegSize(readFileSync(`${dir}/cover.jpg`))).toEqual([1200, 675]);
    },
  );
});

const banners = readdirSync(projectsDir)
  .filter((file) => file.endsWith(".md"))
  .flatMap((file) => {
    const source = readFileSync(new URL(file, projectsDir), "utf8");
    const block = source.match(/^banner:\n((?: {2}.*\n)+)/m)?.[1];
    if (!block) return [];
    const field = (key: string) =>
      block.match(new RegExp(`^ {2}${key}: "?([^"\\n]+)"?$`, "m"))?.[1];
    return [
      {
        slug: file.replace(/\.md$/, ""),
        files: [field("src"), field("lightSrc")].filter(Boolean) as string[],
        size: [Number(field("width")), Number(field("height"))],
      },
    ];
  });

// ProjectHero reserves the banner's space from width and height.
describe("project banners", () => {
  it("finds the projects that have one", () => {
    expect(banners.length).toBeGreaterThanOrEqual(1);
  });

  it.each(banners)(
    "$slug has local SVGs the size its frontmatter says",
    ({ slug, files, size }) => {
      expect(files.length).toBeGreaterThan(0);
      for (const path of files) {
        expect(path).toMatch(new RegExp(`^/projects/${slug}/[\\w-]+\\.svg$`));
        const svg = readFileSync(`${publicDir}${path}`, "utf8");
        const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
        expect(viewBox?.slice(1).map(Number)).toEqual(size);
      }
    },
  );
});
