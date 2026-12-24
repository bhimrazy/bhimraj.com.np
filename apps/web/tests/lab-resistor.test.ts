import { describe, expect, test } from "vitest";
import { bands, digits, ohms, toOhms } from "@/lib/lab/resistor";

const read = (value: number) =>
  bands(value)
    .map(({ name, says }) => `${name} ${says}`)
    .join(", ");

describe("a resistor's bands", () => {
  test("are two digits, then how many zeros", () => {
    expect(digits(220)).toEqual([2, 2, 1]);
    expect(digits(10)).toEqual([1, 0, 0]);
    expect(digits(10000)).toEqual([1, 0, 3]);
  });
  test("give the value back when read", () => {
    for (const value of [10, 22, 47, 220, 470, 1000, 2200, 10000, 4_700_000])
      expect(toOhms(digits(value))).toBe(value);
  });
  test("in words, with gold for 5% either way", () => {
    expect(read(220)).toBe("red 2, red 2, brown ×10, gold ±5%");
    expect(read(47)).toBe("yellow 4, violet 7, black ×1, gold ±5%");
    expect(read(10000)).toBe("brown 1, black 0, orange ×1,000, gold ±5%");
  });
});

test("values are written the way shops write them", () => {
  expect([47, 220, 1000, 2200, 10000, 4_700_000].map(ohms)).toEqual([
    "47 Ω",
    "220 Ω",
    "1 kΩ",
    "2.2 kΩ",
    "10 kΩ",
    "4.7 MΩ",
  ]);
});
