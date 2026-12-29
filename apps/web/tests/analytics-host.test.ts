import { describe, expect, it } from "vitest";
import { isAnalyticsHost } from "@/lib/analytics-host";

describe("where analytics run", () => {
  it("runs on the live site", () => {
    expect(isAnalyticsHost("bhimraj.com.np")).toBe(true);
  });

  it.each([
    "localhost",
    "127.0.0.1",
    "192.168.1.20",
    "bhimraj-com-np-git-some-branch.vercel.app",
    "receipt-ocr.bhimraj.com.np",
    "bhimraj.com.np.example.com",
  ])("stays off on %s", (hostname) => {
    expect(isAnalyticsHost(hostname)).toBe(false);
  });
});
