import { describe, expect, it } from "vitest";
import { COLLAPSE_REFERENCES_AFTER, splitReferences } from "@/lib/references";

describe("collapsing long reference lists", () => {
  it("shows a short list whole", () => {
    expect(splitReferences(COLLAPSE_REFERENCES_AFTER)).toBeNull();
    expect(splitReferences(3)).toBeNull();
  });

  it("shows the first few of a long list and hides the rest", () => {
    expect(splitReferences(11)).toMatchObject({ shown: 5 });
  });

  it("counts every reference in the label, not only the hidden ones", () => {
    expect(splitReferences(14)?.label).toBe("Show all 14 references");
  });
});
