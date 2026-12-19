import type { ComponentPropsWithoutRef, ReactNode } from "react";

/**
 * Inline code that wraps only at its spaces: `rust-lang.rust-analyzer` or
 * `#[pyclass]` moves to the next line whole instead of breaking at the
 * hyphen or bracket. A run wider than the line still breaks, so it never
 * overflows. Code blocks (Shiki's `<code>`, children not a string) pass
 * through unchanged.
 */
export function Code({ children, ...props }: ComponentPropsWithoutRef<"code">) {
  if (typeof children !== "string") return <code {...props}>{children}</code>;
  let at = 0;
  return (
    <code {...props}>
      {children.split(/(\s+)/).map((part) => {
        const start = at;
        at += part.length;
        if (part.trim() === "") return part;
        return (
          <span
            key={start}
            className="inline-block max-w-full [overflow-wrap:anywhere]"
          >
            {part}
          </span>
        );
      })}
    </code>
  );
}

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
    out.push(<Code key={start}>{code}</Code>);
    last = start + match[0].length;
  }
  if (out.length === 0) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}
