import { expect, test } from "vitest";
import { stepInUrl } from "@/lib/lab/address";

const steps = [{ id: "robot" }, { id: "led" }];
const page = "https://example.com/learn/lab";

test("a link can name a step", () => {
  expect(stepInUrl(`${page}#led`, steps)).toBe(1);
  expect(stepInUrl(`${page}?from=mail#robot`, steps)).toBe(0);
});

test("the page itself, or a link to one of its headings, opens no step", () => {
  expect(stepInUrl(page, steps)).toBeNull();
  expect(stepInUrl(`${page}#parts`, steps)).toBeNull();
});
