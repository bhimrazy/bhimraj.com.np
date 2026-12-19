import { describe, expect, it } from "vitest";
import {
  currentChapter,
  sectionCount,
  type TocItem,
  tocGroups,
} from "@/lib/toc";

const h2 = (id: string): TocItem => ({ id, text: id, level: 2 });
const h3 = (id: string): TocItem => ({ id, text: id, level: 3 });

// Two sections with 3 h3s each
const items = [
  h2("a"),
  h3("a1"),
  h3("a2"),
  h3("a3"),
  h2("b"),
  h3("b1"),
  h3("b2"),
  h3("b3"),
];
const openIds = (activeId: string, threshold: number) =>
  tocGroups(items, activeId, threshold)
    .filter((g) => g.open)
    .map((g) => g.heading?.id);

describe("table of contents groups", () => {
  it("never collapses a short table of contents", () => {
    expect(openIds("a", 6)).toEqual(["a", "b"]);
  });

  it("shows only the current section's subheadings once it is long", () => {
    expect(openIds("b", 5)).toEqual(["b"]);
  });

  it("keeps the parent open while one of its subheadings is active", () => {
    expect(openIds("a2", 5)).toEqual(["a"]);
  });

  it("shows only top-level entries before the first heading", () => {
    expect(openIds("", 5)).toEqual([]);
    expect(tocGroups(items, "", 5).map((g) => g.heading?.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("keeps subheadings that come before any h2 visible", () => {
    const groups = tocGroups([h3("x"), h2("a"), h3("a1")], "a", 0);
    expect(groups[0]).toMatchObject({ heading: null, open: true });
    expect(groups[1].open).toBe(true);
  });

  it("collapses only above the default threshold", () => {
    const many = [h2("a"), ...Array.from({ length: 9 }, (_, i) => h3(`s${i}`))];
    expect(tocGroups(many, "").every((g) => g.open)).toBe(false);
    expect(tocGroups(many.slice(0, 9), "").every((g) => g.open)).toBe(true);
  });
});

describe("sections and the current chapter", () => {
  it("counts only top-level entries as sections", () => {
    expect(sectionCount(items)).toBe(2);
  });

  it("names the chapter that holds the active subheading", () => {
    expect(currentChapter(items, "b2")?.id).toBe("b");
    expect(currentChapter(items, "a")?.id).toBe("a");
  });

  it("has no current chapter before the first heading", () => {
    expect(currentChapter(items, "")).toBeNull();
  });
});
