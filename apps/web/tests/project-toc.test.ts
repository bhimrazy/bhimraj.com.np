import { describe, expect, it } from "vitest";
import { hasToc } from "@/components/projects/projects";

const sections = (n: number) => ({
  toc: Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    text: `Section ${i}`,
    level: 2,
  })),
});

describe("the contents list on a project page", () => {
  it("shows from five sections up", () => {
    expect(hasToc(sections(4))).toBe(false);
    expect(hasToc(sections(5))).toBe(true);
  });

  it("counts sections, not the headings inside them", () => {
    const { toc } = sections(3);
    const nested = [1, 2, 3].map((i) => ({
      id: `n${i}`,
      text: `Part ${i}`,
      level: 3,
    }));
    expect(hasToc({ toc: [...toc, ...nested] })).toBe(false);
  });
});
