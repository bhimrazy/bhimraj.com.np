import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

type El = ReactElement<{
  className?: string;
  style?: Record<string, string | number>;
  children?: ReactNode;
}>;

/** The text inside rendered code. */
export function nodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return `${node}`;
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement(node)) return nodeText((node as El).props.children);
  return "";
}

/** `node` without its first `n` characters of text. */
function dropStart(node: ReactNode, n: number): [ReactNode, number] {
  if (n === 0) return [node, 0];
  if (typeof node === "string") {
    const cut = Math.min(n, node.length);
    return [node.slice(cut), n - cut];
  }
  if (Array.isArray(node)) {
    const out: ReactNode[] = [];
    let left = n;
    for (const child of node) {
      const [rest, after] = dropStart(child, left);
      left = after;
      out.push(rest);
    }
    return [out, left];
  }
  if (isValidElement(node)) {
    const el = node as El;
    const [children, left] = dropStart(Children.toArray(el.props.children), n);
    return [cloneElement(el, undefined, children), left];
  }
  return [node, n];
}

/**
 * The server-rendered twin of the editor's hanging indent: each Shiki
 * `.line` that starts with whitespace gets `--indent` and its indent in its
 * own `.lc-indent` span (globals.css wraps under it on narrow screens).
 */
export function hangingIndent(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child;
    const el = child as El;
    if (!el.props.className?.split(" ").includes("line")) {
      return el.props.children === undefined
        ? el
        : cloneElement(el, undefined, hangingIndent(el.props.children));
    }
    const line = nodeText(el.props.children);
    const indent = /^[ \t]*/.exec(line)?.[0] ?? "";
    if (indent.length === 0 || indent.length === line.length) return el;
    const [rest] = dropStart(
      Children.toArray(el.props.children),
      indent.length,
    );
    return cloneElement(
      el,
      {
        style: {
          ...el.props.style,
          "--indent": indent.replace(/\t/g, "    ").length,
        },
      },
      <span className="lc-indent">{indent}</span>,
      rest,
    );
  });
}

function lineTexts(node: ReactNode, out: string[] = []): string[] {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;
    const el = child as El;
    if (el.props.className?.split(" ").includes("line")) {
      out.push(nodeText(el.props.children));
    } else lineTexts(el.props.children, out);
  });
  return out;
}

/** Shiki lines without the indent they all share (code fences nested in MDX keep theirs). */
export function dedentCode(node: ReactNode): ReactNode {
  const indents = lineTexts(node)
    .filter((line) => line.trim() !== "")
    .map((line) => /^ */.exec(line)?.[0].length ?? 0);
  const common = indents.length > 0 ? Math.min(...indents) : 0;
  if (common === 0) return node;
  const walk = (n: ReactNode): ReactNode =>
    Children.map(n, (child) => {
      if (!isValidElement(child)) return child;
      const el = child as El;
      if (el.props.className?.split(" ").includes("line")) {
        return dropStart(child, common)[0];
      }
      return el.props.children === undefined
        ? el
        : cloneElement(el, undefined, walk(el.props.children));
    });
  return walk(node);
}
