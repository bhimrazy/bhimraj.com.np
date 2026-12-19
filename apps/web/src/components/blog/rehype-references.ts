import GithubSlugger from "github-slugger";
import { splitReferences } from "@/lib/references";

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
 * - A long list keeps its first entries and tucks the rest into a native
 *   <details> (works without JS; feeds open it). Entries keep their ids, so
 *   every marker still points at its item.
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
const FOLLOWS_CLASS = "ref-follows";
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

const isMarkerSup = (node: Node | undefined): node is Element =>
  isElement(node, "sup") &&
  node.children.some(
    (c) => isElement(c, "a") && c.properties.dataFootnoteRef != null,
  );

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
  // GFM puts them in the last paragraph, or straight in the <li> when the
  // entry ends in a code block or list.
  const holder =
    [...elements(li)].find((el) =>
      el.children.some((c) => isElement(c) && isBackref(c)),
    ) ?? li;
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

/** Heading text without citation markers. */
export function headingText(node: Node): string {
  if (isMarkerSup(node as Node)) return "";
  if (node.type === "text") return (node as Text).value;
  if (hasChildren(node)) return node.children.map(headingText).join("");
  return "";
}

/**
 * rehype-slug runs before this plugin and puts a marker's number into the
 * heading id ("head1-two"); postMeta's TOC slugs the source text without it.
 * Re-slug headings that hold a marker so the two agree.
 */
function fixHeadingIds(tree: Parent) {
  const slugger = new GithubSlugger();
  for (const el of elements(tree)) {
    if (!/^h[1-6]$/.test(el.tagName) || typeof el.properties.id !== "string") {
      continue;
    }
    if (el.properties.id === GFM_LABEL_ID) continue;
    const plain = headingText(el);
    const slug = slugger.slug(plain);
    if (plain !== textOf(el)) el.properties.id = slug;
  }
}

/** Moves entries past the first few into a closed <details> after the list. */
function collapseLong(section: Element, refsId: string) {
  const index = section.children.findIndex((c) => isElement(c, "ol"));
  const list = section.children[index] as Element | undefined;
  if (!list) return;
  const items = list.children.filter((c) => isElement(c, "li"));
  const split = splitReferences(items.length);
  if (!split) return;

  const rest = items.slice(split.shown);
  const first = list.children.indexOf(rest[0]);
  list.children.splice(first);
  const text = (value: string): Text => ({ type: "text", value });
  const span = (className: string, value: string): Element => ({
    type: "element",
    tagName: "span",
    properties: { className: [className] },
    children: [text(value)],
  });
  section.children.splice(index + 1, 0, {
    type: "element",
    tagName: "details",
    properties: { className: ["ref-more"], dataRefsId: refsId },
    children: [
      {
        type: "element",
        tagName: "summary",
        properties: {},
        children: [
          span("ref-more-closed", split.label),
          span("ref-more-open", "Show fewer"),
        ],
      },
      {
        type: "element",
        tagName: "ol",
        properties: {
          role: "list",
          start: split.shown + 1,
          // CSS numbers entries with a counter, which ignores `start`.
          style: `counter-reset: reference ${split.shown}`,
        },
        children: rest,
      },
    ],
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

  // A post with its own "## References" keeps that id; ours takes the next
  // free one, as postMeta's slugger does.
  const taken = new Set<string>();
  for (const el of elements(tree)) {
    if (typeof el.properties.id === "string") taken.add(el.properties.id);
  }
  let refsId = REFERENCES_ID;
  for (let n = 1; taken.has(refsId); n++) refsId = `${REFERENCES_ID}-${n}`;

  fixHeadingIds(tree);

  const previews = new Map<string, string>();
  for (const el of elements(section)) {
    if (el.tagName === "h2" && el.properties.id === GFM_LABEL_ID) {
      delete el.properties.className;
      el.properties.id = refsId;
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

  collapseLong(section, refsId);

  const markUp = (parent: Parent) => {
    parent.children.forEach((sup, i) => {
      // Text between two markers, even a space, means they are not adjacent.
      if (isMarkerSup(sup) && isMarkerSup(parent.children[i - 1])) {
        sup.properties.className = [FOLLOWS_CLASS];
      }
    });
    for (const child of parent.children) if (hasChildren(child)) markUp(child);
  };
  markUp(tree);

  for (const sup of elements(tree)) {
    if (sup.tagName !== "sup") continue;
    const ref = sup.children.find(
      (c): c is Element =>
        isElement(c, "a") && c.properties.dataFootnoteRef != null,
    );
    if (!ref) continue;
    ref.properties.ariaLabel = `Reference ${textOf(ref).trim()}`;
    ref.properties.ariaDescribedBy = [refsId];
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
