import { describe, expect, it } from "vitest";
import { rehypeTableLabels } from "@/components/learn/rehype-table-labels";

type N = { type: string; [k: string]: unknown };

const text = (value: string): N => ({ type: "text", value });
const el = (tagName: string, children: N[] = [], properties = {}): N => ({
  type: "element",
  tagName,
  properties,
  children,
});
const row = (tag: string, cells: string[]) =>
  el(
    "tr",
    cells.map((c) => el(tag, [el("code", [text(c)])])),
  );

const table = (cols: string[], body: string[][]) =>
  el("table", [
    el("thead", [row("th", cols)]),
    el(
      "tbody",
      body.map((r) => row("td", r)),
    ),
  ]);

const run = (tree: N) => {
  (rehypeTableLabels() as (t: N) => void)(tree);
  return tree;
};

type Cell = { properties: { dataLabel?: string; dataAside?: string } };
const bodyCells = (t: N) =>
  (t.children as N[])[1].children
    ? ((t.children as N[])[1].children as N[]).flatMap(
        (r) => r.children as unknown as Cell[],
      )
    : [];

describe("rehypeTableLabels", () => {
  it("labels body cells of a three-column table nested in a wrapper", () => {
    const t = table(["Code", "Output", "Note"], [["a", "b", "c"]]);
    run(el("div", [t]));
    expect(t.properties).toEqual({ className: ["stack-sm"] });
    expect(bodyCells(t).map((c) => c.properties.dataLabel)).toEqual([
      "Code",
      "Output",
      "Note",
    ]);
  });

  it("marks a last Lesson column to sit beside the first label", () => {
    const t = table(["Rust", "Python", "Lesson"], [["a", "b", "2.1"]]);
    run(t);
    expect(bodyCells(t).map((c) => c.properties.dataAside)).toEqual([
      undefined,
      undefined,
      "",
    ]);
  });

  it("leaves two-column tables alone", () => {
    const t = table(["A", "B"], [["1", "2"]]);
    run(el("div", [t]));
    expect(t.properties).toEqual({});
    expect(bodyCells(t).every((c) => !c.properties.dataLabel)).toBe(true);
  });
});
