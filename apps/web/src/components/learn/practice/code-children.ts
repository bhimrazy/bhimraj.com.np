import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

type Props = { className?: unknown; children?: ReactNode };

/**
 * A fenced code block as MDX hands it to a component: Shiki's `<pre
 * class="shiki">` (through the lesson `pre` override), or the `.code-block`
 * frame a `title="…"` fence gets.
 */
function isCodeBlock(node: ReactNode): node is ReactElement<Props> {
  if (!isValidElement<Props>(node)) return false;
  const { className } = node.props;
  return (
    typeof className === "string" && /\b(shiki|code-block)\b/.test(className)
  );
}

/** Top-level children with fragments opened (Shiki output arrives in one). */
function flatChildren(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<Props>(child) && child.type === Fragment
      ? flatChildren(child.props.children)
      : [child],
  );
}

/** Splits a component's MDX children into its code blocks and everything else, in order. */
export function splitCode(children: ReactNode): {
  code: ReactElement<Props>[];
  rest: ReactNode[];
} {
  const code: ReactElement<Props>[] = [];
  const rest: ReactNode[] = [];
  for (const child of flatChildren(children)) {
    if (isCodeBlock(child)) code.push(child);
    else rest.push(child);
  }
  return { code, rest };
}

/** The first code block and the children around it, order kept. */
export function takeFirstCode(children: ReactNode): {
  code: ReactElement<Props> | null;
  rest: ReactNode[];
} {
  const all = flatChildren(children);
  const i = all.findIndex(isCodeBlock);
  if (i < 0) return { code: null, rest: all };
  return {
    code: all[i] as ReactElement<Props>,
    rest: [...all.slice(0, i), ...all.slice(i + 1)],
  };
}

/** The source text of a rendered code block (Shiki keeps the newlines as text). */
export function codeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(codeText).join("");
  if (isValidElement<Props>(node)) return codeText(node.props.children);
  return "";
}
