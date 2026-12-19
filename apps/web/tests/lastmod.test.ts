import { describe, expect, it } from "vitest";
import { latestDate } from "@/lib/lastmod";

describe("latestDate", () => {
  it("returns the newest date", () => {
    expect(latestDate(["2026-10-14", "2026-12-17", "2024-01-01"])).toEqual(
      new Date("2026-12-17"),
    );
  });

  it("skips missing and invalid values", () => {
    expect(latestDate([undefined, "nope", "2025-05-05"])).toEqual(
      new Date("2025-05-05"),
    );
  });

  it("returns undefined when nothing is usable, never the current time", () => {
    expect(latestDate([])).toBeUndefined();
    expect(latestDate([undefined, ""])).toBeUndefined();
  });
});
