import { expect, test } from "vitest";
import { keepUnits } from "@/lib/lab/units";

test("a number stays on the same line as its unit", () => {
  expect(keepUnits("From 5 V, 220 Ω lets 13.6 mA through")).toBe(
    "From 5\u00a0V, 220\u00a0Ω lets 13.6\u00a0mA through",
  );
  expect(keepUnits("1.5 A and 4.7 MΩ")).toBe("1.5\u00a0A and 4.7\u00a0MΩ");
});

test("a number before an ordinary word is left alone", () => {
  expect(keepUnits("all 5 steps, 2 very small")).toBe(
    "all 5 steps, 2 very small",
  );
});
