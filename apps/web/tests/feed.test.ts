import { describe, expect, it } from "vitest";
import { buildRssFeed } from "@/lib/feed";

const post = {
  title: "Post & title",
  description: "d",
  slug: "s",
  publishedAt: "2023-04-11",
  tags: ["a"],
};

function body(html: string, updatedAt?: string) {
  const xml = buildRssFeed([{ ...post, html, updatedAt }]);
  return {
    xml,
    encoded: xml.split("<![CDATA[")[1].split("]]>")[0],
  };
}

describe("buildRssFeed", () => {
  it("makes root-relative URLs absolute and leaves protocol-relative ones alone", () => {
    const { encoded } = body(
      '<p><img src="/blog/x.png"><a href="/blog/y">y</a><a href="//cdn/x">c</a></p>',
    );
    expect(encoded).toContain('src="https://bhimraj.com.np/blog/x.png"');
    expect(encoded).toContain('href="https://bhimraj.com.np/blog/y"');
    expect(encoded).toContain('href="//cdn/x"');
  });

  it("drops heading permalinks", () => {
    const { encoded } = body(
      '<h2 id="a">A<a class="heading-anchor" href="#a" aria-label="Link to A"></a></h2>',
    );
    expect(encoded).toBe("<h2>A</h2>");
  });

  it("drops reference hover previews", () => {
    const { encoded } = body(
      '<p>x<sup><a href="#fn-a">1</a><span class="ref-preview" aria-hidden="true">Src</span></sup></p>',
    );
    expect(encoded).toBe(
      '<p>x<sup><a href="https://bhimraj.com.np/blog/s#fn-a">1</a></sup></p>',
    );
  });

  it("sends links to a place in the post to the post's own page", () => {
    const { encoded } = body('<p><a href="#setup">Setup</a></p>');
    expect(encoded).toBe(
      '<p><a href="https://bhimraj.com.np/blog/s#setup">Setup</a></p>',
    );
  });

  it("drops the arrows from a reference back to the text", () => {
    const one =
      '<li id="fn-a"><p>Src. <span class="ref-backlinks"><a href="#r" data-footnote-backref="" class="data-footnote-backref">↩︎</a></span></p></li>';
    const many =
      '<li><p>Src. <span class="ref-backlinks"><span class="ref-backarrow" aria-hidden="true">↩︎</span><a href="#r" data-footnote-backref="">a</a> <a href="#r-2" data-footnote-backref="">b</a></span></p></li>';
    expect(body(one).encoded).toMatch(/^<li><p>Src\.\s*<\/p><\/li>$/);
    expect(body(many).encoded).toMatch(/^<li><p>Src\.\s*<\/p><\/li>$/);
  });

  it("keeps code as plain text, without the page's colours", () => {
    const { encoded } = body(
      '<pre class="shiki" style="--shiki-dark:#fff" tabindex="0"><code><span class="line" data-line="1"><span style="--shiki-dark:#F97583">if</span><span> a &lt; b:</span></span>\n<span class="line" data-line="2">  go()</span></code></pre>',
    );
    expect(encoded).toBe("<pre><code>if a &lt; b:\n  go()</code></pre>");
  });

  it("keeps the attributes a reader uses", () => {
    const { encoded } = body(
      '<img class="c" src="https://x.dev/a.png" alt="A chart" width="8" height="4" loading="lazy"/><ol role="list" start="6"><li>x</li></ol>',
    );
    expect(encoded).toBe(
      '<img src="https://x.dev/a.png" alt="A chart" width="8" height="4"><ol start="6"><li>x</li></ol>',
    );
  });

  it("escapes channel text and uses the newest publish or update date", () => {
    const { xml } = body("<p>x</p>", "2024-01-02");
    expect(xml).toContain("<title>Post &amp; title</title>");
    expect(xml).toContain("<lastBuildDate>Tue, 02 Jan 2024 00:00:00 GMT");
  });

  it("fails loudly on an invalid date", () => {
    expect(() =>
      buildRssFeed([{ ...post, html: "", publishedAt: "not a date" }]),
    ).toThrow(/Invalid post date/);
  });
});

describe("buildRssFeed CDATA", () => {
  it("splits ]]> so it can't end the section early", () => {
    const xml = buildRssFeed([{ ...post, html: "<p>a]]>b</p>" }]);
    expect(xml).toContain("a]]]]><![CDATA[>b");
  });
});
