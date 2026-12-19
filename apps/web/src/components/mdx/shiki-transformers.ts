import { transformerMetaHighlight } from "@shikijs/transformers";
import { isRustcOutput, RUSTC_STYLE, rustcLine } from "./rustc-output";

type ShikiTransformer = ReturnType<typeof transformerMetaHighlight>;

/** `title="unet.py"` (or single quotes) in a code fence's meta string. */
function parseTitle(meta: string | undefined): string | null {
  const match = meta?.match(/\btitle=(?:"([^"]*)"|'([^']*)')/);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

/** Adds 1-based `data-line` to every line and wraps `title="…"` blocks in a titled frame. */
function transformerCodeFrame(): ShikiTransformer {
  return {
    name: "site:code-frame",
    line(node, line) {
      node.properties["data-line"] = line;
    },
    root(root) {
      const title = parseTitle(this.options.meta?.__raw);
      const pre = root.children.find((node) => node.type === "element");
      if (!title || pre?.type !== "element") return;
      root.children = [
        {
          type: "element",
          tagName: "div",
          properties: { className: ["code-block"] },
          children: [
            {
              type: "element",
              tagName: "div",
              properties: { className: ["code-block-title"] },
              children: [{ type: "text", value: title }],
            },
            pre,
          ],
        },
      ];
    },
  };
}

/**
 * For a fence whose meta has `fold` (a long file in a lesson's `<Files>`):
 * marks the lines a folded view hides. It keeps the first lines and the
 * highlighted (changed) lines with two lines around each; `data-fold="gap"`
 * marks a kept line after hidden ones. The CSS is in globals.css.
 */
function transformerFold(): ShikiTransformer {
  const head = 10;
  const around = 2;
  return {
    name: "site:fold",
    code(code) {
      if (!/(^|\s)fold(\s|$)/.test(this.options.meta?.__raw ?? "")) return;
      const lines = code.children.filter((node) => node.type === "element");
      const changed = lines.flatMap((line, i) =>
        String(line.properties.class ?? "").includes("highlighted") ? [i] : [],
      );
      // A new file has no highlights: show more of its start.
      const keepHead = changed.length > 0 ? head : head * 2;
      let hidden = false;
      lines.forEach((line, i) => {
        const keep =
          i < keepHead || changed.some((c) => Math.abs(c - i) <= around);
        if (!keep) line.properties["data-fold"] = "hide";
        else if (hidden) line.properties["data-fold"] = "gap";
        hidden = !keep;
      });
    },
  };
}

/**
 * A ```text fence that starts like a rustc diagnostic gets rustc's colours.
 * The styles set Shiki's own variables, so `.shiki span` in globals.css
 * applies them in both themes; parts without a kind inherit the block's.
 */
function transformerRustc(): ShikiTransformer {
  return {
    name: "site:rustc",
    tokens(lines) {
      if (this.options.lang !== "text" || !isRustcOutput(this.source)) return;
      return lines.map((line) => {
        let offset = line[0]?.offset ?? 0;
        return rustcLine(line.map((t) => t.content).join("")).map(
          ({ text, kind }) => {
            const token = { content: text, offset };
            offset += text.length;
            if (!kind) return token;
            const { color, bold } = RUSTC_STYLE[kind];
            const style: Record<string, string> = {};
            for (const theme of ["light", "dark"]) {
              if (color) style[`--shiki-${theme}`] = `var(${color})`;
              if (bold) style[`--shiki-${theme}-font-weight`] = "bold";
            }
            return { ...token, htmlStyle: style };
          },
        );
      });
    },
  };
}

/** Every code block: `{1,4-6}` line highlights and a `title="…"` filename bar. */
export const codeTransformers: ShikiTransformer[] = [
  transformerMetaHighlight(),
  transformerCodeFrame(),
  transformerFold(),
  transformerRustc(),
];
