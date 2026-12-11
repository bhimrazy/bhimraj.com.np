import type { ReactNode } from "react";

/**
 * Renders `like this` in a prop string (a question, a choice, a self-check
 * point) as `<code>`, the way Markdown would in the body. MDX passes props
 * through as plain strings, so this is the only formatting they get. An
 * unmatched backtick stays as text.
 */
export function inlineCode(text: string): ReactNode {
  const parts = text.split("`");
  if (parts.length < 3) return text;
  // An odd count of backticks leaves the last one unmatched.
  const closed = parts.length % 2 === 1 ? parts.length : parts.length - 1;
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1 && i < closed) {
      out.push(<code key={i}>{part}</code>);
    } else if (i >= closed) {
      out.push(`\`${part}`);
    } else if (part) {
      out.push(part);
    }
  }
  return out;
}
