import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Segmented } from "@/components/mdx/controls";

const options = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
  { value: "c", label: "C" },
] as const;

const tabIndexes = (value: "a" | "b" | "c") =>
  [
    ...renderToStaticMarkup(
      <Segmented
        value={value}
        options={options}
        onChange={() => {}}
        label="Pick one"
      />,
    ).matchAll(/<button[^>]*tabindex="(-?\d)"/g),
  ].map((m) => m[1]);

describe("Segmented", () => {
  it("makes the selected option the only tab stop", () => {
    expect(tabIndexes("a")).toEqual(["0", "-1", "-1"]);
    expect(tabIndexes("b")).toEqual(["-1", "0", "-1"]);
  });
});
