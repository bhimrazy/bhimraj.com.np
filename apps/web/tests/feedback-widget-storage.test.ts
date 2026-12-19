import { afterEach, describe, expect, it, vi } from "vitest";
import { readMemory } from "@/lib/feedback-widget-storage";

describe("readMemory", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stored = (value: object) =>
    vi.stubGlobal("window", {
      localStorage: { getItem: () => JSON.stringify(value) },
    });

  it("counts auto-opens from before the nudge as visits with one", () => {
    stored({ status: "seen", autoOpens: 2, updatedAt: 5 });
    expect(readMemory()).toEqual({ status: "seen", nudges: 2, updatedAt: 5 });
  });

  it("reads nudges when both are there", () => {
    stored({ status: "new", nudges: 1, autoOpens: 2, updatedAt: 5 });
    expect(readMemory().nudges).toBe(1);
  });
});
