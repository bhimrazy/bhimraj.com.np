import { describe, expect, it } from "vitest";
import {
  describeDiff,
  diffCode,
  lineList,
  markedLines,
} from "@/components/learn/code-diff";

const SOLUTION = `fn main() {
    top.sort();
    top.reverse();
    top.truncate(5);
    println!("{n} {word}");
}`;

describe("the marks in the solution panel", () => {
  it("says where a line went when two are swapped, not that it is missing", () => {
    const mine = SOLUTION.replace(
      "top.sort();\n    top.reverse();",
      "top.reverse();\n    top.sort();",
    );
    const diff = diffCode(mine, SOLUTION);
    expect(diff).toEqual({
      missing: [],
      moved: [{ at: 3, mine: 2 }],
      extra: [],
    });
    expect(markedLines(diff)).toEqual([3]);
    expect(describeDiff(diff)).toContain(
      "In a different place: line 3, which is line 2 in yours.",
    );
  });

  it("marks a line the learner left out", () => {
    const mine = SOLUTION.replace("    top.reverse();\n", "");
    expect(diffCode(mine, SOLUTION)).toEqual({
      missing: [3],
      moved: [],
      extra: [],
    });
  });

  it("names a line only the learner has", () => {
    const mine = SOLUTION.replace("(5);", "(5);\n    top.sort();");
    expect(diffCode(mine, SOLUTION)).toEqual({
      missing: [],
      moved: [],
      extra: [5],
    });
  });

  it("ignores spacing, blank lines and comments", () => {
    const mine = `fn main(){
  // most common first
  top.sort( );

  top.reverse(); // flip
  top.truncate( 5 );
  println!( "{n} {word}" );
}`;
    expect(diffCode(mine, SOLUTION)).toEqual({
      missing: [],
      moved: [],
      extra: [],
    });
  });

  it("keeps spaces and slashes inside a string: they change the output", () => {
    expect(
      diffCode(SOLUTION.replace("{n} {word}", "{n}  {word}"), SOLUTION),
    ).toEqual({ missing: [5], moved: [], extra: [5] });
    expect(diffCode('let a = "x//y";', 'let a = "x//z";').missing).toEqual([1]);
  });

  it("does not join words that need a space between them", () => {
    expect(diffCode("letmut top;", "let mut top;").missing).toEqual([1]);
  });

  it("marks the whole solution when nothing is written yet", () => {
    expect(diffCode("", "a\n\nb").missing).toEqual([1, 3]);
  });
});

describe("the sentence above the solution", () => {
  it("groups lines that follow each other", () => {
    expect(lineList([4])).toBe("line 4");
    expect(lineList([4, 5, 6, 9])).toBe("lines 4 to 6 and 9");
    expect(lineList([1, 3, 5])).toBe("lines 1, 3 and 5");
  });

  it("says when there is no difference left", () => {
    expect(describeDiff({ missing: [], moved: [], extra: [] })).toContain(
      "is the same",
    );
  });

  it("names each side that has a difference, and only that side", () => {
    expect(describeDiff({ missing: [3], moved: [], extra: [] })).not.toContain(
      "Only in",
    );
    expect(describeDiff({ missing: [], moved: [], extra: [5] })).not.toContain(
      "Not in",
    );
  });
});
