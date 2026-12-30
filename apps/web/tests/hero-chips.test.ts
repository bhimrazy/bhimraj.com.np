import { describe, expect, it } from "vitest";
import { withUtm } from "@/lib/hero-chips";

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
