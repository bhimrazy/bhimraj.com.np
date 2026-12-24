import { describe, expect, test } from "vitest";
import { type Box, ringSize, spread } from "@/components/learn/bench/layout";

const room = { W: 360, H: 328, top: 60, corner: 62 };
const label = (cx: number, cy: number): Box => ({ cx, cy, w: 70, h: 32 });
const clash = (boxes: Box[]) =>
  boxes.some((a, i) =>
    boxes
      .slice(i + 1)
      .some(
        (b) =>
          Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 &&
          Math.abs(a.cy - b.cy) < (a.h + b.h) / 2,
      ),
  );

describe("labels over the scene", () => {
  test("five resistors close together on a small phone don't cover each other", () => {
    const labels = [0, 1, 2, 3, 4].map((i) => label(200, 150 + i * 22));
    spread(labels, room);
    expect(clash(labels)).toBe(false);
  });
  test("keep their order, so each stays next to its own part", () => {
    const labels = [0, 1, 2, 3, 4].map((i) => label(200, 150 + i * 22));
    spread(labels, room);
    const down = labels.map((l) => l.cy);
    expect(down).toEqual(down.toSorted((a, b) => a - b));
  });
  test("stay in the picture and below the line that says what to do", () => {
    const labels = [label(-50, 0), label(900, 900)];
    spread(labels, room);
    for (const { cx, cy, w, h } of labels) {
      expect(cx - w / 2).toBeGreaterThanOrEqual(0);
      expect(cx + w / 2).toBeLessThanOrEqual(room.W);
      expect(cy - h / 2).toBeGreaterThanOrEqual(room.top);
      expect(cy + h / 2).toBeLessThanOrEqual(room.H);
    }
  });
  test("leave the corner to the button that turns the view", () => {
    const last = label(340, 320);
    spread([last], room);
    expect(last.cy + last.h / 2).toBeLessThanOrEqual(room.H - room.corner);
  });
});

test("rings of two places close together don't touch", () => {
  expect(ringSize([20]) * 2).toBeLessThan(20);
  expect(ringSize([500])).toBe(10);
});
