import type { ReactNode } from "react";

/** A run of backticks, content that doesn't end in one, the same run again. */
const CODE_SPAN = /(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g;

/**
 * Renders `like this` in a prop string (a question, a choice, a self-check
 * point) as `<code>`, the way Markdown would in the body. MDX passes props
 * through as plain strings, so this is the only formatting they get.
 * ``double`` backticks work as in Markdown; an unmatched backtick and an
 * empty pair stay as text.
 */
export function inlineCode(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(CODE_SPAN)) {
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    let code = match[2];
    // Markdown strips one space each side, so `` `x` `` can show backticks.
    if (code.length > 2 && code.startsWith(" ") && code.endsWith(" ")) {
      code = code.slice(1, -1);
    }
    out.push(<code key={start}>{code}</code>);
    last = start + match[0].length;
  }
  if (out.length === 0) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}
