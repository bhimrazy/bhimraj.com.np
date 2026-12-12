import { join, resolve, sep } from "node:path";
import { imageSize } from "./image-size";
import { headingText, references } from "./rehype-references";

/**
 * Rehype plugin that upgrades compiled blog markdown into editorial markup:
 *
 * - `<p><img></p>` becomes `<figure>`; a following "Figure: …" paragraph
 *   becomes its `<figcaption>` (the "Figure:" prefix is rendered by CSS).
 *   Local images get their width and height from the file in `public/`.
 * - h2/h3 headings get a hover/focus permalink anchor.
 * - Tables are wrapped in a horizontally scrollable container.
 * - GFM footnotes become References (see rehype-references.ts).
 * - External links open in a new tab.
 *
 * Only structure changes — the author's words are left untouched.
 * Types are declared locally to avoid depending on `@types/hast` directly.
 */

interface Text {
  type: "text";
  value: string;
}

interface Element {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: Node[];
}

interface Parent {
  type: string;
  children: Node[];
}

type Node = Text | Element | { type: string; children?: Node[] };

const isElement = (node: Node | undefined, tag?: string): node is Element =>
  node?.type === "element" &&
  (tag === undefined || (node as Element).tagName === tag);

const isBlank = (node: Node) =>
  node.type === "text" && (node as Text).value.trim() === "";

const hasChildren = (node: Node): node is Parent =>
  Array.isArray((node as Parent).children);

function textContent(node: Node): string {
  if (node.type === "text") return (node as Text).value;
  if (hasChildren(node)) return node.children.map(textContent).join("");
  return "";
}

/** Index of the next non-whitespace sibling after `index`, or -1. */
function nextContentIndex(children: Node[], index: number) {
  for (let i = index + 1; i < children.length; i++) {
    if (!isBlank(children[i])) return i;
  }
  return -1;
}

const CAPTION_PREFIX = /^\s*figure\s*:\s*/i;

/** Strip a leading "Figure:" from the first text node, unwrapping `<em>`. */
function toCaptionChildren(p: Element): Node[] {
  let children = p.children;
  const only = children.filter((c) => !isBlank(c));
  if (only.length === 1 && isElement(only[0], "em")) {
    children = only[0].children;
  }
  const [first, ...rest] = children;
  if (first?.type === "text") {
    const value = (first as Text).value.replace(CAPTION_PREFIX, "");
    return value ? [{ type: "text", value }, ...rest] : rest;
  }
  return children;
}

export interface ArticleOptions {
  /** The post's cover. When the body shows it, it is the page's main image. */
  cover?: string;
  /** Where `/…` image paths live. */
  publicDir?: string;
}

/** Sets width and height from the file in `publicDir`. Any problem leaves the image unsized. */
function sizeImage(img: Element, publicDir: string) {
  const src = img.properties.src;
  // Site paths only; `//host/…` is another site.
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//"))
    return;
  try {
    const root = resolve(publicDir);
    const file = join(root, decodeURIComponent(src.replace(/[?#].*$/, "")));
    // join() resolves `..`, so this keeps reads inside publicDir.
    if (!file.startsWith(root + sep)) return;
    const size = imageSize(file);
    if (!size) return;
    img.properties.width = size.width;
    img.properties.height = size.height;
  } catch {
    // Missing, unreadable or truncated file: a broken image, not a failed build.
  }
}

function transformFigures(parent: Parent, options: Required<ArticleOptions>) {
  const { children } = parent;
  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    if (!isElement(node, "p")) continue;

    const content = node.children.filter((c) => !isBlank(c));
    const img = content[0];
    if (content.length !== 1 || !isElement(img, "img")) continue;

    sizeImage(img, options.publicDir);
    // The page shows the cover above the body unless the body has it, so
    // only the cover loads eagerly. An eager image is also preloaded, and a
    // preload for an image far down the page goes unused.
    if (img.properties.src === options.cover) {
      img.properties.fetchPriority = "high";
    } else {
      img.properties.loading = "lazy";
    }
    img.properties.decoding = "async";

    const figure: Element = {
      type: "element",
      tagName: "figure",
      properties: {},
      children: [img],
    };

    const captionIndex = nextContentIndex(children, i);
    const captionNode = children[captionIndex];
    if (
      isElement(captionNode, "p") &&
      CAPTION_PREFIX.test(textContent(captionNode))
    ) {
      figure.children.push({
        type: "element",
        tagName: "figcaption",
        properties: {},
        children: toCaptionChildren(captionNode),
      });
      children.splice(i, captionIndex - i + 1, figure);
    } else {
      children[i] = figure;
    }
  }
}

function walk(node: Node, visit: (el: Element, parent: Parent) => void) {
  if (!hasChildren(node)) return;
  // Copy: visitors may replace children in place.
  for (const child of [...node.children]) {
    if (isElement(child)) visit(child, node);
    walk(child, visit);
  }
}

export default function rehypeArticle({
  cover = "",
  publicDir = join(process.cwd(), "public"),
}: ArticleOptions = {}) {
  return (tree: Parent) => {
    transformFigures(tree, { cover, publicDir });
    references(tree);

    walk(tree, (el, parent) => {
      const id = el.properties.id;
      // The References label (in GFM's <section>) is a quiet caption, not a
      // section to link to.
      if (
        (el.tagName === "h2" || el.tagName === "h3") &&
        id &&
        !isElement(parent, "section")
      ) {
        el.children.push({
          type: "element",
          tagName: "a",
          properties: {
            className: ["heading-anchor"],
            href: `#${id}`,
            ariaLabel: `Link to section: ${headingText(el).trim()}`,
          },
          children: [],
        });
      }

      if (el.tagName === "table") {
        const index = parent.children.indexOf(el);
        parent.children[index] = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["table-wrap"],
            tabIndex: 0,
            role: "region",
            ariaLabel: "Scrollable table",
          },
          children: [el],
        };
      }

      const href = el.properties.href;
      if (el.tagName === "a" && typeof href === "string") {
        if (isExternal(href)) {
          el.properties.target = "_blank";
          el.properties.rel = ["noopener", "noreferrer"];
        }
      }
    });
  };
}

/** Absolute http(s) links to any host other than this site's. */
function isExternal(href: string): boolean {
  if (!/^https?:\/\//.test(href)) return false;
  try {
    const { hostname } = new URL(href);
    return (
      hostname !== "bhimraj.com.np" && !hostname.endsWith(".bhimraj.com.np")
    );
  } catch {
    return false;
  }
}
