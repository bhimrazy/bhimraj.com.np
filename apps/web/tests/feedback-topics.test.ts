import { describe, expect, it } from "vitest";
import { contextTopic, isReason, nudgeLine } from "@/lib/feedback-topics";

describe("contextTopic", () => {
  it("returns the lesson topic on a lesson, not the course overview", () => {
    expect(contextTopic("/learn/rust/ownership")).toBe("This lesson");
    expect(contextTopic("/learn/rust")).toBeNull();
    expect(contextTopic("/learn")).toBeNull();
  });

  it("returns the course topic on a course page only", () => {
    expect(contextTopic("/resources/mit-6-5940-efficient-ai")).toBe(
      "This course",
    );
    expect(contextTopic("/resources/mit-6-5940-efficient-ai/")).toBe(
      "This course",
    );
    expect(contextTopic("/resources")).toBeNull();
    expect(contextTopic("/resources/a/b")).toBeNull();
  });

  it("returns null elsewhere", () => {
    expect(contextTopic("/")).toBeNull();
    expect(contextTopic("/blog/x")).toBeNull();
  });
});

describe("isReason", () => {
  it("accepts every topic a data-open-chat value may name", () => {
    for (const r of ["This lesson", "This course", "Site feedback"])
      expect(isReason(r)).toBe(true);
    expect(isReason("")).toBe(false);
    expect(isReason(undefined)).toBe(false);
  });
});

describe("nudgeLine", () => {
  it("fits the page", () => {
    expect(nudgeLine("/learn/rust/ownership", "time")).toMatch(/lesson/);
    expect(nudgeLine("/learn/rust", "time")).toMatch(/course/);
    expect(nudgeLine("/resources/cs336", "time")).toMatch(/video or link/);
    expect(nudgeLine("/blog/some-post", "time")).toMatch(/post/);
    expect(nudgeLine("/projects", "time")).toMatch(/my work/);
    expect(nudgeLine("/", "time")).toMatch(/Questions or ideas/);
  });

  it("says something else to someone who read to the end", () => {
    for (const path of ["/", "/blog/x", "/learn/rust/ownership", "/resources"])
      expect(nudgeLine(path, "end")).not.toBe(nudgeLine(path, "time"));
  });
});
