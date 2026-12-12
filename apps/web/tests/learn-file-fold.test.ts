import rehypeShiki from "@shikijs/rehype";
import type { Root } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import { FOLD_AT } from "@/components/learn/project";
import { remarkLessonCode } from "@/components/learn/remark-lesson-code";
import { codeTransformers } from "@/components/mdx/shiki-transformers";

/** A ```rust fence with `meta`, highlighted as the lessons are. */
async function highlight(code: string, meta?: string) {
  const tree = {
    type: "root",
    children: [
      {
        type: "element",
        tagName: "pre",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "code",
            properties: { className: ["language-rust"] },
            data: meta ? { meta } : undefined,
            children: [{ type: "text", value: code }],
          },
        ],
      },
    ],
  };
  return unified()
    .use(rehypeShiki, {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
      transformers: codeTransformers,
    })
    .run(tree as never);
}

// Shiki loads its grammar and themes on first use, which takes seconds on a busy CI runner.
const SHIKI_MS = 30_000;

const numbered = (n: number) =>
  Array.from({ length: n }, (_, i) => `let x${i + 1} = ${i + 1};`).join("\n");

describe("folding long files in <Files>", () => {
  it("marks only files longer than FOLD_AT, and counts every file's lines", () => {
    const source = `<Files>\n\n\`\`\`rust title="src/a.rs"\n${numbered(FOLD_AT + 1)}\n\`\`\`\n\n\`\`\`rust title="src/b.rs" {2}\n${numbered(3)}\n\`\`\`\n\n</Files>`;
    const processor = unified()
      .use(remarkParse)
      .use(remarkMdx)
      .use(remarkLessonCode);
    const tree = processor.runSync(processor.parse(source)) as Root;
    const node = tree.children[0];
    if (node.type !== "mdxJsxFlowElement") throw new Error("no element");
    const lines = node.attributes.find(
      (a) => a.type === "mdxJsxAttribute" && a.name === "lines",
    )?.value;
    expect(lines).toBe(`${FOLD_AT + 1}\n3`);
    const metas = node.children.flatMap((c) =>
      c.type === "code" ? [c.meta] : [],
    );
    expect(metas).toEqual(['title="src/a.rs" fold', 'title="src/b.rs" {2}']);
  });

  it(
    "hides all but the head and the changed lines with two around each",
    async () => {
      const hast = await highlight(numbered(60), "{40} fold");
      const marks: (string | undefined)[] = [];
      const walk = (node: {
        type: string;
        properties?: Record<string, unknown>;
        children?: unknown[];
      }) => {
        if (node.type === "element" && "data-line" in (node.properties ?? {})) {
          marks.push(node.properties?.["data-fold"] as string | undefined);
        }
        for (const child of node.children ?? []) walk(child as typeof node);
      };
      walk(hast as never);
      expect(marks).toHaveLength(60);
      const shown = marks.flatMap((m, i) => (m === "hide" ? [] : [i + 1]));
      expect(shown).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 38, 39, 40, 41, 42,
      ]);
      expect(marks[37]).toBe("gap");
    },
    SHIKI_MS,
  );

  it(
    "leaves code without fold alone",
    async () => {
      const hast = await highlight(numbered(60));
      expect(JSON.stringify(hast)).not.toContain("data-fold");
    },
    SHIKI_MS,
  );
});
