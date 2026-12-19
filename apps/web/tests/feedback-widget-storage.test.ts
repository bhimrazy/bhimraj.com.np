import { describe, expect, it } from "vitest";
import { shouldNudge, type WidgetMemory } from "@/lib/feedback-widget-storage";

const DAY = 24 * 60 * 60 * 1000;
const now = 100 * DAY;
const mem = (patch: Partial<WidgetMemory>): WidgetMemory => ({
  status: "new",
  nudges: 0,
  updatedAt: 0,
  ...patch,
});

describe("shouldNudge", () => {
  it("nudges a new visitor", () => {
    expect(shouldNudge(mem({}), now)).toBe(true);
  });

  it("leaves three days between nudges", () => {
    expect(shouldNudge(mem({ nudges: 1, updatedAt: now - 2 * DAY }), now)).toBe(
      false,
    );
    expect(shouldNudge(mem({ nudges: 1, updatedAt: now - 3 * DAY }), now)).toBe(
      true,
    );
  });

  it("stops for good after a message or three nudges", () => {
    expect(shouldNudge(mem({ status: "submitted" }), now)).toBe(false);
    expect(shouldNudge(mem({ nudges: 3 }), now)).toBe(false);
  });

  it("rests two weeks after the chat was opened or a nudge dismissed", () => {
    for (const status of ["seen", "dismissed"] as const) {
      expect(shouldNudge(mem({ status, updatedAt: now - 13 * DAY }), now)).toBe(
        false,
      );
      expect(shouldNudge(mem({ status, updatedAt: now - 14 * DAY }), now)).toBe(
        true,
      );
    }
  });
});
