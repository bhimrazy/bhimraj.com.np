import { describe, expect, it } from "vitest";
import { imageSize } from "@/components/blog/image-size";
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
