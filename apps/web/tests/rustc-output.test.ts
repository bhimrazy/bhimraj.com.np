import { describe, expect, it } from "vitest";
import { isRustcOutput, rustcLine } from "@/components/mdx/rustc-output";

const kinds = (line: string) =>
  rustcLine(line).map(({ text, kind }) => [text, kind ?? null]);

describe("rustc output colours", () => {
  it("recognises a diagnostic by its first line", () => {
    expect(isRustcOutput("error[E0382]: borrow of moved value")).toBe(true);
    expect(isRustcOutput("warning: unused variable")).toBe(true);
    expect(isRustcOutput("   Compiling playground")).toBe(false);
  });

  it("splits the header into its level and a bold message", () => {
    expect(kinds("error[E0382]: borrow of moved value: `ids`")).toEqual([
      ["error[E0382]", "error"],
      [": borrow of moved value: `ids`", "message"],
    ]);
    expect(kinds("warning: unused variable: `x`")[0]).toEqual([
      "warning",
      "warning",
    ]);
  });

  it("colours the gutter, keeps source code plain", () => {
    expect(kinds("  --> src/main.rs:47:16")).toEqual([
      ["  ", null],
      ["-->", "gutter"],
      [" src/main.rs:47:16", null],
    ]);
    expect(kinds('45 |     let ids = to_ids("cat");')).toEqual([
      ["45 |", "gutter"],
      ['     let ids = to_ids("cat");', null],
    ]);
  });

  it("gives each label the colour of its marks", () => {
    expect(kinds("   |                ^^^ value borrowed here")).toEqual([
      ["   |", "gutter"],
      ["                ", null],
      ["^^^", "primary"],
      [" ", null],
      ["value borrowed here", "primary"],
    ]);
    const mixed = kinds("   |   -------^ the trait is not implemented");
    expect(mixed.filter(([, k]) => k === "secondary")[0]).toEqual([
      "-------",
      "secondary",
    ]);
    expect(mixed.at(-1)).toEqual(["the trait is not implemented", "primary"]);
    // A label under a connector belongs to a secondary mark above.
    expect(kinds("   |           in this method").at(-1)).toEqual([
      "in this method",
      "secondary",
    ]);
  });

  it("makes notes bold and leaves other lines alone", () => {
    expect(kinds("   = note: see issue")).toEqual([
      ["   ", null],
      ["= ", "gutter"],
      ["note:", "note"],
      [" see issue", null],
    ]);
    expect(kinds("help: consider cloning")[0]).toEqual(["help:", "note"]);
    expect(kinds("running 3 tests")).toEqual([["running 3 tests", null]]);
  });
});
