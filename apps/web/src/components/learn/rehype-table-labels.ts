/**
 * Rehype plugin for lessons: on tables with three or more columns, copies
 * each header cell's text onto the matching body cells as `data-label` and
 * adds the `stack-sm` class, so CSS can stack the rows on phones with the
 * column name above each value. A last "Lesson" column's cells also get
 * `data-aside`. Types are local, as in `rehype-article`.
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

const isElement = (node: Node, tag?: string): node is Element =>
  node.type === "element" &&
  (tag === undefined || (node as Element).tagName === tag);

const childrenOf = (node: Node): Node[] =>
  (node as { children?: Node[] }).children ?? [];

function textContent(node: Node): string {
  if (node.type === "text") return (node as Text).value;
  return childrenOf(node).map(textContent).join("");
}

const cellsOf = (row: Element) =>
  row.children.filter(
    (c): c is Element => isElement(c, "td") || isElement(c, "th"),
  );

function rowsOf(section: Element) {
  return section.children.filter((c): c is Element => isElement(c, "tr"));
}

function labelTable(table: Element) {
  const sections = table.children.filter((c): c is Element => isElement(c));
  const head = sections.find((s) => s.tagName === "thead");
  const headerRow = head ? rowsOf(head)[0] : undefined;
  if (!headerRow) return;
  const labels = cellsOf(headerRow).map((c) => textContent(c).trim());
  if (labels.length < 3) return;

  // A last "Lesson" column holds only a number like "2.1": stacked, it moves
  // up beside the row's first label instead of taking two lines of its own.
  const asideAt = labels.at(-1) === "Lesson" ? labels.length - 1 : -1;
  for (const section of sections) {
    if (section.tagName !== "tbody") continue;
    for (const row of rowsOf(section)) {
      cellsOf(row).forEach((cell, i) => {
        if (labels[i]) cell.properties.dataLabel = labels[i];
        if (i === asideAt) cell.properties.dataAside = "";
      });
    }
  }
  const existing = table.properties.className;
  table.properties.className = [
    ...(Array.isArray(existing) ? existing : []),
    "stack-sm",
  ];
}

function visit(node: Node) {
  if (isElement(node, "table")) labelTable(node);
  for (const child of childrenOf(node)) visit(child);
}

export function rehypeTableLabels() {
  return (tree: Node) => visit(tree);
}
