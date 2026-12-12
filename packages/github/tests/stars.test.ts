import { afterEach, describe, expect, it, vi } from "vitest";
import { getFeaturedRepoStats } from "../src/fetchers/stars";
import { weeksToTimestamps } from "../src/star-history";

const WEEK = 1_700_000_000;
const DAY = 86_400;

const repo = {
  stargazers_count: 5,
  forks_count: 1,
  description: null,
  language: "Python",
  html_url: "https://github.com/o/r",
};

function json(body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { headers });
}

describe("weeksToTimestamps", () => {
  it("expands weekly buckets into one sorted timestamp per star", () => {
    const timestamps = weeksToTimestamps([
      { week: WEEK + 7 * DAY, total: 1, days: [0, 0, 1, 0, 0, 0, 0] },
      { week: WEEK, total: 3, days: [2, 0, 0, 1, 0, 0, 0] },
    ]);
    expect(timestamps).toEqual([
      WEEK * 1000,
      WEEK * 1000,
      (WEEK + 3 * DAY) * 1000,
      (WEEK + 9 * DAY) * 1000,
    ]);
  });
});

describe("getFeaturedRepoStats", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("follows pagination and builds a cumulative series ending at the total", async () => {
    const page2 = "https://api.github.com/page2";
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/repos/o/r")) return json(repo);
      if (url === page2) {
        return json([
          { week: WEEK + 7 * DAY, total: 2, days: [0, 2, 0, 0, 0, 0, 0] },
        ]);
      }
      return json([{ week: WEEK, total: 3, days: [1, 0, 0, 2, 0, 0, 0] }], {
        link: `<${page2}>; rel="next"`,
      });
    });

    const stats = await getFeaturedRepoStats("o/r");
    expect(stats?.history.map((p) => p.stars)).toEqual([1, 2, 3, 4, 5]);
    expect(stats?.history.at(-1)?.stars).toBe(stats?.stars);
    const times = stats?.history.map((p) => p.t) ?? [];
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("returns null when a history page fails, so no partial curve is kept", async () => {
    const page2 = "https://api.github.com/page2";
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/repos/o/r")) return json(repo);
      if (url === page2) return new Response(null, { status: 404 });
      return json([{ week: WEEK, total: 3, days: [1, 0, 0, 2, 0, 0, 0] }], {
        link: `<${page2}>; rel="next"`,
      });
    });

    expect(await getFeaturedRepoStats("o/r")).toBeNull();
  });
});
