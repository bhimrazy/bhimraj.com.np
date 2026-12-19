import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { imageSize, publicImageSize } from "@/components/blog/image-size";
import rehypeArticle from "@/components/blog/rehype-article";

type El = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: El[];
};

const el = (
  tagName: string,
  properties: Record<string, unknown>,
  ...children: El[]
): El => ({ type: "element", tagName, properties, children });

const figureImages = (tree: El) =>
  tree.children
    .filter((c) => c.tagName === "figure")
    .map((f) => f.children[0].properties);

describe("imageSize", () => {
  it.each([
    ["public/blog/unet/example-image-for-road-segmentation.png", 1356, 576],
    ["public/blog/eda/request-driven-vs-event-driven.jpg", 1582, 780],
    ["public/projects/chatterbox-tts/cover.webp", 1600, 900],
  ])("reads %s", (file, width, height) => {
    expect(imageSize(file)).toEqual({ width, height });
  });
});

describe("publicImageSize", () => {
  const publicDir = mkdtempSync(join(tmpdir(), "public-"));
  mkdirSync(join(publicDir, "blog"));
  writeFileSync(join(publicDir, "blog", "cover.png"), png(1200, 675));

  it("sizes a site image from its file in public/", () => {
    expect(publicImageSize("/blog/cover.png", publicDir)).toEqual({
      width: 1200,
      height: 675,
    });
  });

  it("reads nothing outside public/ or from another site", () => {
    expect(publicImageSize("/../package.json")).toBeNull();
    expect(publicImageSize("//example.com/x.png")).toBeNull();
    expect(publicImageSize("/blog/missing.png")).toBeNull();
  });
});

describe("post images", () => {
  const cover = "/blog/eda/event-driven-architecture.png";
  const tree = () =>
    el(
      "root",
      {},
      el("p", {}, el("img", { src: cover })),
      el(
        "p",
        {},
        el("img", { src: "/blog/eda/request-driven-vs-event-driven.jpg" }),
      ),
      el("p", {}, el("img", { src: "https://example.com/x.png" })),
    );

  it("gives local images their file's width and height", () => {
    const t = tree();
    rehypeArticle({ cover })(t);
    const [first, second, remote] = figureImages(t);
    expect(first).toMatchObject({ width: 1200, height: 630 });
    expect(second).toMatchObject({ width: 1582, height: 780 });
    expect(remote).not.toHaveProperty("width");
  });

  it("loads only the cover eagerly", () => {
    const t = tree();
    rehypeArticle({ cover })(t);
    const [first, second, remote] = figureImages(t);
    expect(first).toMatchObject({ fetchPriority: "high" });
    expect(first).not.toHaveProperty("loading");
    expect(second).toMatchObject({ loading: "lazy" });
    expect(remote).toMatchObject({ loading: "lazy" });
  });

  it("lazy-loads every image when the cover is shown above the body", () => {
    const t = tree();
    rehypeArticle({ cover: "/elsewhere.png" })(t);
    for (const img of figureImages(t)) expect(img.loading).toBe("lazy");
  });
});

// Hand-built headers, so tests don't depend on real files.
function png(width: number, height: number) {
  const buf = Buffer.alloc(24);
  buf.write("\x89PNG\r\n\x1a\n", 0, "latin1");
  buf.write("IHDR", 12, "latin1");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}
function gif(width: number, height: number) {
  const buf = Buffer.alloc(13);
  buf.write("GIF89a", 0, "latin1");
  buf.writeUInt16LE(width, 6);
  buf.writeUInt16LE(height, 8);
  return buf;
}
function webp(chunk: "VP8L" | "VP8X", width: number, height: number) {
  const buf = Buffer.alloc(30);
  buf.write("RIFF", 0, "latin1");
  buf.write("WEBP", 8, "latin1");
  buf.write(chunk, 12, "latin1");
  if (chunk === "VP8L") {
    buf[20] = 0x2f;
    buf.writeUInt32LE((width - 1) | ((height - 1) << 14), 21);
  } else {
    buf.writeUIntLE(width - 1, 24, 3);
    buf.writeUIntLE(height - 1, 27, 3);
  }
  return buf;
}

describe("imageSize, synthetic headers", () => {
  const dir = mkdtempSync(join(tmpdir(), "image-size-"));
  const file = (name: string, data: Buffer) => {
    const path = join(dir, name);
    writeFileSync(path, data);
    return path;
  };

  it("reads GIF", () => {
    expect(imageSize(file("a.gif", gif(320, 200)))).toEqual({
      width: 320,
      height: 200,
    });
  });

  it("reads lossless WebP (VP8L), up to the 16384 limit", () => {
    expect(imageSize(file("a.webp", webp("VP8L", 16384, 9)))).toEqual({
      width: 16384,
      height: 9,
    });
  });

  it("reads extended WebP (VP8X)", () => {
    expect(imageSize(file("b.webp", webp("VP8X", 3000, 2000)))).toEqual({
      width: 3000,
      height: 2000,
    });
  });

  it("returns null for formats it does not read", () => {
    expect(imageSize(file("a.svg", Buffer.from("<svg></svg>")))).toBeNull();
  });
});

describe("post images that can't be sized", () => {
  // A stand-in public/ with one good image, one truncated one and a directory.
  const root = mkdtempSync(join(tmpdir(), "public-"));
  const publicDir = join(root, "public");
  mkdirSync(join(publicDir, "img"), { recursive: true });
  writeFileSync(join(publicDir, "img", "ok.gif"), gif(40, 30));
  writeFileSync(
    join(publicDir, "img", "cut.png"),
    Buffer.from("\x89PNG\r\n", "latin1"),
  );
  writeFileSync(join(root, "secret.gif"), gif(1, 1));

  const sized = (src: string) => {
    const t = el("root", {}, el("p", {}, el("img", { src })));
    rehypeArticle({ publicDir })(t);
    return figureImages(t)[0];
  };

  it("sizes a good image, ignoring a query or hash", () => {
    expect(sized("/img/ok.gif")).toMatchObject({ width: 40, height: 30 });
    expect(sized("/img/ok.gif?v=2")).toMatchObject({ width: 40, height: 30 });
    expect(sized("/img/ok.gif#top")).toMatchObject({ width: 40, height: 30 });
  });

  it.each([
    ["a missing file", "/img/missing.png"],
    ["a truncated file", "/img/cut.png"],
    ["a directory", "/img"],
    ["a protocol-relative URL", "//cdn.example.com/img/ok.gif"],
    ["a path outside public/", "/../secret.gif"],
    ["a bad % escape", "/img/%E0%A4%A.png"],
  ])("leaves %s unsized without throwing", (_, src) => {
    const img = sized(src);
    expect(img).not.toHaveProperty("width");
    expect(img).not.toHaveProperty("height");
    expect(img).toMatchObject({ src, loading: "lazy" });
  });
});
