import { describe, expect, it } from "vitest";
import { projectHasToc } from "@/lib/toc";

const headings = (n: number, level = 2) =>
  Array.from({ length: n }, (_, i) => ({
    id: `h${level}-${i}`,
    text: `Heading ${i}`,
    level,
  }));

describe("the contents list on a project page", () => {
  it("shows from five sections up", () => {
    expect(projectHasToc(headings(4))).toBe(false);
    expect(projectHasToc(headings(5))).toBe(true);
  });

  it("counts sections, not the headings inside them", () => {
    expect(projectHasToc([...headings(3), ...headings(3, 3)])).toBe(false);
  });
});
