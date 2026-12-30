import { describe, expect, it } from "vitest";
import {
  isReadingPage,
  mayNudge,
  nudgeLine,
  nudgeWait,
  shareSeen,
  shouldNudge,
  type Visit,
} from "@/lib/feedback-nudge";
import type { WidgetMemory } from "@/lib/feedback-widget-storage";

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const now = 100 * DAY;
const mem = (patch: Partial<WidgetMemory> = {}): WidgetMemory => ({
  status: "new",
  nudges: 0,
  updatedAt: 0,
  ...patch,
});
const visit = (patch: Partial<Visit> = {}): Visit => ({
  pages: [],
  last: 0,
  quiet: false,
  returning: false,
  ...patch,
});

describe("shouldNudge (a new visit)", () => {
  it("allows a first-time visitor", () => {
    expect(shouldNudge(mem(), now)).toBe(true);
  });

  it("leaves three days between visits with notes", () => {
    const daysOn = (days: number) =>
      shouldNudge(mem({ nudges: 1, updatedAt: now - days * DAY }), now);
    expect(daysOn(2)).toBe(false);
    expect(daysOn(3)).toBe(true);
  });

  it("stops after a message or three visits with notes", () => {
    expect(shouldNudge(mem({ status: "submitted" }), now)).toBe(false);
    expect(shouldNudge(mem({ nudges: 2, updatedAt: 0 }), now)).toBe(true);
    expect(shouldNudge(mem({ nudges: 3, updatedAt: 0 }), now)).toBe(false);
  });

  it("rests two weeks after the chat was opened or a note dismissed", () => {
    for (const status of ["seen", "dismissed"] as const) {
      const daysOn = (days: number) =>
        shouldNudge(mem({ status, updatedAt: now - days * DAY }), now);
      expect(daysOn(13)).toBe(false);
      expect(daysOn(14)).toBe(true);
    }
  });
});

describe("mayNudge (a page in the visit)", () => {
  // After the visit's first note, memory was just written: recent, nudges 1.
  const during = mem({ nudges: 1, updatedAt: now });

  it("allows another page later in the same visit", () => {
    expect(mayNudge(visit({ pages: ["/"] }), "/blog", during, now)).toBe(true);
  });

  it("never repeats a page", () => {
    expect(mayNudge(visit({ pages: ["/"] }), "/", during, now)).toBe(false);
  });

  it("stops at two notes a visit", () => {
    const pages = ["/", "/blog"];
    expect(mayNudge(visit({ pages }), "/oss", during, now)).toBe(false);
  });

  it("stops after a dismissal in another tab", () => {
    const dismissed = mem({ status: "dismissed", nudges: 1, updatedAt: now });
    const seen = visit({ pages: ["/"], last: now - MIN });
    expect(mayNudge(seen, "/blog", dismissed, now)).toBe(false);
  });

  it("allows the second note after a rest that ended", () => {
    // An old open, then this visit's first note rewrote the memory.
    const rested = mem({ status: "seen", nudges: 2, updatedAt: now - MIN });
    const seen = visit({ pages: ["/"], last: now - MIN });
    expect(mayNudge(seen, "/blog", rested, now)).toBe(true);
  });

  it("stops for the visit after a dismissal or an open", () => {
    expect(mayNudge(visit({ quiet: true }), "/", mem(), now)).toBe(false);
  });

  it("asks shouldNudge for the visit's first note", () => {
    expect(mayNudge(visit(), "/", during, now)).toBe(false);
    expect(mayNudge(visit(), "/", mem(), now)).toBe(true);
  });
});

describe("nudgeWait", () => {
  it("leaves two minutes between notes", () => {
    expect(nudgeWait(visit(), now)).toBe(0);
    expect(nudgeWait(visit({ pages: ["/"], last: now - MIN }), now)).toBe(MIN);
    expect(nudgeWait(visit({ pages: ["/"], last: now - 3 * MIN }), now)).toBe(
      0,
    );
  });
});

describe("a post or lesson", () => {
  it("waits for reading, unlike the pages that list them", () => {
    expect(isReadingPage("/blog/some-post")).toBe(true);
    expect(isReadingPage("/learn/rust/ownership")).toBe(true);
    for (const path of ["/", "/blog", "/learn/rust", "/resources/cs336"])
      expect(isReadingPage(path)).toBe(false);
  });

  it("counts the part that has been on screen", () => {
    const seen = (top: number) => shareSeen({ top, height: 10_000 }, 1_000);
    expect(seen(1_200)).toBe(0); // still below the window
    expect(seen(0)).toBe(0.1);
    expect(seen(-3_000)).toBe(0.4);
    expect(seen(-20_000)).toBe(1); // past it, in the comments
  });

  it("has nothing to count before it is laid out", () => {
    expect(shareSeen({ top: 0, height: 0 }, 1_000)).toBe(0);
  });
});

describe("nudgeLine", () => {
  it.each([
    ["/learn/rust", /course/],
    ["/learn", /course/],
    ["/resources/cs336", /this course fits/],
    ["/resources", /where to start/],
    ["/blog", /Looking for a post/],
    ["/projects", /my work/],
    ["/oss", /my work/],
    ["/research", /my work/],
    ["/learnings", /I'm Bhimraj/],
    ["/", /I'm Bhimraj/],
  ])("fits %s", (path, line) => {
    expect(nudgeLine(path, "time")).toMatch(line);
  });

  it.each([
    "/",
    "/blog",
    "/learn",
    "/resources",
    "/resources/cs336",
    "/projects",
  ])("says something else at the end of %s", (path) => {
    expect(nudgeLine(path, "end")).not.toBe(nudgeLine(path, "time"));
  });

  it("asks about the post or lesson while it's being read", () => {
    expect(nudgeLine("/blog/x", "read")).toMatch(/this post/);
    expect(nudgeLine("/learn/rust/ownership", "read")).toMatch(/unclear/);
  });

  it("thanks home visitors for stopping by, not for reading", () => {
    expect(nudgeLine("/", "end")).toMatch(/stopping by/);
  });

  it("welcomes a returning visitor on home, and only there", () => {
    expect(nudgeLine("/", "time", true)).toMatch(/see you again/);
    expect(nudgeLine("/", "end", true)).toMatch(/stopping by/);
    expect(nudgeLine("/blog", "time", true)).toMatch(/Looking for a post/);
  });
});
