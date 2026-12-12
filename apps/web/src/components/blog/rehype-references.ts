/**
 * Turns GFM footnotes (`text[^id]` … `[^id]: source`) into the article's
 * References: numbered superscript markers in the text and a compact list at
 * the end. Called from rehypeArticle, so posts and lessons both get it.
 *
 * - The screen-reader-only "Footnotes" label becomes a visible "References"
 *   with the id `references`, which the old hand-written headings had.
 * - Each marker gets an accessible name ("Reference 2") and a plain-text
 *   preview of its source, shown on hover or keyboard focus by CSS.
 * - Links whose text is a bare URL show host + path, so they fit a phone.
 *
 * Types are declared locally, like rehypeArticle, to avoid `@types/hast`.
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

type Node = Text | Element | { type: string; children?: Node[] };

interface Parent {
  type: string;
  children: Node[];
}

const GFM_LABEL_ID = "footnote-label";
export const REFERENCES_ID = "references";
// U+FE0E keeps iOS from drawing ↩ as an emoji.
const BACK_ARROW = "↩︎";
const MAX_URL_TEXT = 48;

const isElement = (node: Node | undefined, tag?: string): node is Element =>
  node?.type === "element" &&
  (tag === undefined || (node as Element).tagName === tag);

const hasChildren = (node: Node): node is Parent =>
  Array.isArray((node as Parent).children);

function* elements(node: Node): Generator<Element> {
  if (!hasChildren(node)) return;
  for (const child of node.children) {
    if (isElement(child)) yield child;
    yield* elements(child);
  }
}

const isBackref = (el: Element) => el.properties.dataFootnoteBackref != null;

const isBackGroup = (el: Element) =>
  String(el.properties.className).includes("ref-backlinks");

/** Text of a node, leaving out back links. */
function textOf(node: Node): string {
  if (node.type === "text") return (node as Text).value;
  if (isElement(node) && (isBackref(node) || isBackGroup(node))) return "";
  if (hasChildren(node)) return node.children.map(textOf).join("");
  return "";
}

/**
 * `https://www.example.com/a/b/` → `example.com/a/b`. Past `max` characters
 * the middle of the path gives way to "…", keeping the host and the last
 * segment.
 */
export function shortUrl(href: string, max = MAX_URL_TEXT): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  const full = host + path;
  if (full.length <= max) return full;
  const last = path.slice(path.lastIndexOf("/"));
  return `${host}/…${last}`.length <= max
    ? `${host}/…${last}`
    : `${full.slice(0, max - 1)}…`;
}

const looksLikeUrl = (text: string) => /^https?:\/\/\S+$/.test(text.trim());

function tidyEntry(li: Element) {
  const backrefs: Element[] = [];
  for (const el of elements(li)) {
    if (el.tagName !== "a") continue;
    if (isBackref(el)) {
      backrefs.push(el);
      continue;
    }
    const href = el.properties.href;
    const text = textOf(el);
    if (typeof href === "string" && looksLikeUrl(text)) {
      el.children = [{ type: "text", value: shortUrl(href) }];
    }
  }
  if (backrefs.length === 0) return;

  // One mention: a plain ↩. Several: "↩ a b c", one letter per mention,
  // instead of GFM's "↩ ↩² ↩³".
  const many = backrefs.length > 1;
  backrefs.forEach((el, i) => {
    el.children = [
      { type: "text", value: many ? String.fromCharCode(97 + i) : BACK_ARROW },
    ];
    // GFM labels the second mention of 1 "Back to reference 1-2".
    const n = /(\d+)(?:-\d+)?$/.exec(String(el.properties.ariaLabel))?.[1];
    if (n) {
      el.properties.ariaLabel = many
        ? `Back to text, reference ${n}, mention ${i + 1}`
        : `Back to text, reference ${n}`;
    }
  });

  // Keep the back links together so they never wrap apart.
  const holder = [...elements(li)].find((el) =>
    el.children.some((c) => isElement(c) && isBackref(c)),
  );
  if (!holder) return;
  const first = holder.children.findIndex((c) => isElement(c) && isBackref(c));
  const group = holder.children.splice(first);
  holder.children.push({
    type: "element",
    tagName: "span",
    properties: { className: ["ref-backlinks"] },
    children: many
      ? [
          {
            type: "element",
            tagName: "span",
            properties: { className: ["ref-backarrow"], ariaHidden: "true" },
            children: [{ type: "text", value: BACK_ARROW }],
          },
          ...group,
        ]
      : group,
  });
}

export function references(tree: Parent) {
  let section: Element | undefined;
  for (const el of elements(tree)) {
    if (el.tagName === "section" && el.properties.dataFootnotes != null) {
      section = el;
      break;
    }
  }
  if (!section) return;

  const previews = new Map<string, string>();
  for (const el of elements(section)) {
    if (el.tagName === "h2" && el.properties.id === GFM_LABEL_ID) {
      delete el.properties.className;
      el.properties.id = REFERENCES_ID;
      el.children = [{ type: "text", value: "References" }];
    }
    if (el.tagName === "ol") {
      // `list-style: none` drops list semantics in Safari; keep them.
      el.properties.role = "list";
    }
    if (el.tagName === "li" && typeof el.properties.id === "string") {
      tidyEntry(el);
      previews.set(
        `#${el.properties.id}`,
        textOf(el).replace(/\s+/g, " ").trim(),
      );
    }
  }

  for (const sup of elements(tree)) {
    if (sup.tagName !== "sup") continue;
    const ref = sup.children.find(
      (c): c is Element =>
        isElement(c, "a") && c.properties.dataFootnoteRef != null,
    );
    if (!ref) continue;
    ref.properties.ariaLabel = `Reference ${textOf(ref).trim()}`;
    ref.properties.ariaDescribedBy = [REFERENCES_ID];
    const preview = previews.get(String(ref.properties.href));
    if (preview) {
      sup.children.push({
        type: "element",
        tagName: "span",
        properties: { className: ["ref-preview"], ariaHidden: "true" },
        children: [{ type: "text", value: preview }],
      });
    }
  }
}
