import { describe, expect, it } from "vitest";
import { inTurn, withUtm } from "@/lib/hero-chips";

describe("hero chips that take turns", () => {
  const items = ["rust", "vps"] as const;

  it("starts with the first item, which is what the server renders", () => {
    expect(inTurn(items, 0)).toBe("rust");
  });

  it("moves to the next item on each visit and wraps around", () => {
    expect([1, 2, 3].map((v) => inTurn(items, v))).toEqual([
      "vps",
      "rust",
      "vps",
    ]);
  });

  it("copes with a bad stored count", () => {
    expect(inTurn(items, -1)).toBe("vps");
    expect(inTurn(items, 2.7)).toBe("rust");
  });
});

describe("links to the owner's own products", () => {
  it("say they came from the home page", () => {
    const url = new URL(
      withUtm("https://receipt-ocr.bhimraj.com.np", "home_hero"),
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      utm_source: "bhimraj.com.np",
      utm_medium: "referral",
      utm_campaign: "home_hero",
    });
  });

  it("keep a query the link already has", () => {
    const url = new URL(
      withUtm("https://vps-ready.bhimraj.com.np/?ref=x", "c"),
    );
    expect(url.searchParams.get("ref")).toBe("x");
  });
});
