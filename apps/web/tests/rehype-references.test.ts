import { compileMDX } from "@content-collections/mdx";
import { MDXContent } from "@content-collections/mdx/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { describe, expect, it } from "vitest";
import { feedHtml } from "@/components/blog/feed-html";
import rehypeArticle from "@/components/blog/rehype-article";
import { shortUrl } from "@/components/blog/rehype-references";

type El = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: Node[];
};
type Node = El | { type: "text"; value: string };

const text = (value: string): Node => ({ type: "text", value });
const el = (
  tagName: string,
  properties: Record<string, unknown>,
  ...children: Node[]
): El => ({ type: "element", tagName, properties, children });

// The shape mdast-util-to-hast gives `Text[^a] again[^a].` + `[^a]: Src <url>`.
function gfmTree() {
  const ref = (k: string) =>
    el(
      "sup",
      {},
      el(
        "a",
        {
          href: "#user-content-fn-a",
          id: `user-content-fnref-a${k}`,
          dataFootnoteRef: true,
          ariaDescribedBy: ["footnote-label"],
        },
        text("1"),
      ),
    );
  const backref = (k: string, label: string) =>
    el(
      "a",
      {
        href: `#user-content-fnref-a${k}`,
        dataFootnoteBackref: "",
        ariaLabel: label,
        className: ["data-footnote-backref"],
      },
      text("↩"),
    );
  return {
    type: "root",
    children: [
      el("p", {}, text("Text"), ref(""), text(" again"), ref("-2"), text(".")),
      el(
        "section",
        { dataFootnotes: true, className: ["footnotes"] },
        el(
          "h2",
          { className: ["sr-only"], id: "footnote-label" },
          text("Footnotes"),
        ),
        el(
          "ol",
          {},
          el(
            "li",
            { id: "user-content-fn-a" },
            el(
              "p",
              {},
              text("Src. "),
              el(
                "a",
                { href: "https://www.example.com/docs/page/" },
                text("https://www.example.com/docs/page/"),
              ),
              text(" "),
              backref("", "Back to reference 1"),
              text(" "),
              backref("-2", "Back to reference 1-2"),
            ),
          ),
        ),
      ),
    ],
  };
}

function find(node: Node | { children: Node[] }, test: (e: El) => boolean) {
  const out: El[] = [];
  const visit = (n: Node | { children: Node[] }) => {
    if ("tagName" in n && test(n)) out.push(n);
    if ("children" in n) n.children.forEach(visit);
  };
  visit(node);
  return out;
}

const textOf = (n: Node): string =>
  n.type === "text" ? n.value : n.children.map(textOf).join("");

describe("references", () => {
  const tree = gfmTree();
  rehypeArticle()(tree);

  it("shows a References heading with no permalink", () => {
    const [h2] = find(tree, (e) => e.tagName === "h2");
    expect(h2.properties).toEqual({ id: "references" });
    expect(h2.children).toEqual([text("References")]);
  });

  it("names each marker and points it at the heading", () => {
    const refs = find(tree, (e) => e.properties.dataFootnoteRef === true);
    expect(refs).toHaveLength(2);
    for (const ref of refs) {
      expect(ref.properties.ariaLabel).toBe("Reference 1");
      expect(ref.properties.ariaDescribedBy).toEqual(["references"]);
    }
  });

  it("adds a plain-text preview of the source after each marker", () => {
    const previews = find(tree, (e) =>
      String(e.properties.className).includes("ref-preview"),
    );
    expect(previews).toHaveLength(2);
    expect(previews[0].properties.ariaHidden).toBe("true");
    expect(textOf(previews[0])).toBe("Src. example.com/docs/page");
  });

  it("shortens bare-URL link text and keeps the href", () => {
    const [link] = find(
      tree,
      (e) => e.properties.href === "https://www.example.com/docs/page/",
    );
    expect(textOf(link)).toBe("example.com/docs/page");
    expect(link.properties.target).toBe("_blank");
  });

  it("shows one ↩ and a letter per mention when cited more than once", () => {
    const back = find(tree, (e) => e.properties.dataFootnoteBackref === "");
    expect(back.map(textOf)).toEqual(["a", "b"]);
    expect(back.map((b) => b.properties.ariaLabel)).toEqual([
      "Back to text, reference 1, mention 1",
      "Back to text, reference 1, mention 2",
    ]);
    const [group] = find(tree, (e) =>
      String(e.properties.className).includes("ref-backlinks"),
    );
    const [arrow, ...links] = group.children.filter(
      (c) => c.type === "element",
    ) as El[];
    // U+FE0E keeps iOS from drawing ↩ as an emoji.
    expect(textOf(arrow)).toBe("↩︎");
    expect(arrow.properties.ariaHidden).toBe("true");
    expect(links).toEqual(back);
  });

  it("shows a plain ↩ when cited once", () => {
    const once = gfmTree();
    const [li] = find(once, (e) => e.tagName === "li");
    const p = li.children[0] as El;
    p.children = p.children.slice(0, -2);
    rehypeArticle()(once);
    const back = find(once, (e) => e.properties.dataFootnoteBackref === "");
    expect(back.map(textOf)).toEqual(["↩︎"]);
    expect(back[0].properties.ariaLabel).toBe("Back to text, reference 1");
  });

  it("leaves a post without footnotes alone", () => {
    const plain = { type: "root", children: [el("p", {}, text("x"))] };
    rehypeArticle()(plain);
    expect(plain.children).toEqual([el("p", {}, text("x"))]);
  });
});

describe("shortUrl", () => {
  it("drops the scheme, www and a trailing slash", () => {
    expect(shortUrl("https://www.ibm.com/think/topics/eda/")).toBe(
      "ibm.com/think/topics/eda",
    );
  });

  it("keeps the host and last segment of a long path", () => {
    expect(
      shortUrl(
        "https://example.com/news/security/2026/october/binance-laptop-theft",
      ),
    ).toBe("example.com/…/binance-laptop-theft");
  });

  it("cuts a long last segment and leaves non-URLs as they are", () => {
    expect(shortUrl(`https://a.io/${"x".repeat(80)}`)).toHaveLength(48);
    expect(shortUrl("not a url")).toBe("not a url");
  });
});

describe("references through the real MDX pipeline", () => {
  // The same plugins as the blog collection, with remark-gfm's own output.
  async function compile(content: string) {
    return compileMDX(
      { cache: (key, fn) => fn(key) } as Parameters<typeof compileMDX>[0],
      {
        content,
        _meta: {
          filePath: "x.mdx",
          fileName: "x.mdx",
          directory: ".",
          extension: "mdx",
          path: "x",
        },
      },
      {
        remarkPlugins: [remarkGfm],
        rehypePlugins: [rehypeSlug, rehypeArticle],
      },
    );
  }
  const render = async (content: string) =>
    renderToStaticMarkup(
      createElement(MDXContent, { code: await compile(content) }),
    );
  const renderFeed = async (content: string) =>
    feedHtml(await compile(content), "/blog/x");
  const sups = (html: string) =>
    [...html.matchAll(/<sup( class="[^"]*")?>/g)].map((m) => m[1] ?? "");

  it("marks a marker that touches the one before it", async () => {
    const html = await render("A.[^a][^b] B.\n\n[^a]: One.\n[^b]: Two.\n");
    expect(sups(html)).toEqual(["", ' class="ref-follows"']);
  });

  it("does not mark markers with text or a space between them", async () => {
    const html = await render(
      "A.[^a] text [^b] and[^a] [^b].\n\n[^a]: One.\n[^b]: Two.\n",
    );
    expect(sups(html)).toEqual(["", "", "", ""]);
  });

  it("groups back links when an entry ends in a code block", async () => {
    const html = await render(
      "A[^a] and[^a].\n\n[^a]:\n    Intro.\n\n    ```sh\n    ls\n    ```\n",
    );
    expect(html).toContain("ref-backlinks");
    expect(html).toContain("Back to text, reference 1, mention 2");
  });

  it("keeps a citation out of its heading's id and permalink label", async () => {
    const html = await render("## Head[^a] two\n\nText.\n\n[^a]: One.\n");
    expect(html).toContain('id="head-two"');
    expect(html).toContain("Link to section: Head two");
  });

  it("does not repeat the references id when the post has its own", async () => {
    const html = await render(
      "A[^a].\n\n## References\n\nMine.\n\n[^a]: One.\n",
    );
    expect(html.match(/id="references"/g)).toHaveLength(1);
    expect(html).toContain('id="references-1"');
  });

  const cited = (n: number) =>
    [
      Array.from({ length: n }, (_, i) => `Claim[^r${i}].`).join(" "),
      Array.from({ length: n }, (_, i) => `[^r${i}]: Source ${i}.`).join("\n"),
    ].join("\n\n");

  it("keeps a short list whole, with no control", async () => {
    const html = await render(cited(4));
    expect(html).not.toContain("ref-more");
  });

  it("puts the later entries of a long list behind one control and keeps every id", async () => {
    const html = await render(cited(12));
    expect(html).toContain("Show all 12 references");
    const [before, after] = html.split('class="ref-more"');
    expect(before.match(/<li /g)).toHaveLength(5);
    expect(after.match(/<li /g)).toHaveLength(7);
    for (let i = 0; i < 12; i++) {
      expect(html).toContain(`id="user-content-fn-r${i}"`);
    }
    expect(after).toContain('style="counter-reset:reference 5"');
  });

  it("gives feed readers the whole long list, with no control", async () => {
    const html = await renderFeed(cited(12));
    expect(html.match(/<li /g)).toHaveLength(12);
    expect(html).toContain('start="6"');
    expect(html).not.toMatch(/<details|Show all|Show fewer/);
  });

  it("opens the post's own folds in the feed too", async () => {
    const html = await renderFeed(
      "<details>\n<summary>More detail</summary>\n\nHidden text.\n\n</details>\n",
    );
    expect(html).toContain('<details open=""><summary>More detail</summary>');
  });
});
