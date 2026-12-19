import { describe, expect, it } from "vitest";
import { contextTopic, isReason, nudgeLine } from "@/lib/feedback-topics";

describe("contextTopic", () => {
  it("returns the lesson topic on a lesson, not the course overview", () => {
    expect(contextTopic("/learn/rust/ownership")).toBe("This lesson");
    expect(contextTopic("/learn/rust")).toBeNull();
    expect(contextTopic("/learn")).toBeNull();
    expect(contextTopic("/learn/rust/ownership/")).toBe("This lesson");
    expect(contextTopic("/learn/rust/ownership/extra")).toBeNull();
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
  it.each([
    ["/learn/rust/ownership", /lesson/],
    ["/learn/rust", /course/],
    ["/learn", /course/],
    ["/resources/cs336", /broken or missing/],
    ["/resources", /Looking for something/],
    ["/blog/some-post", /post/],
    ["/projects", /my work/],
    ["/oss", /my work/],
    ["/blog", /Questions or ideas/],
    ["/learnings", /Questions or ideas/],
    ["/", /Questions or ideas/],
  ])("fits %s", (path, line) => {
    expect(nudgeLine(path, "time")).toMatch(line);
  });

  it.each([
    "/",
    "/blog/x",
    "/learn",
    "/learn/rust/ownership",
    "/resources",
    "/resources/cs336",
    "/projects",
  ])("says something else at the end of %s", (path) => {
    expect(nudgeLine(path, "end")).not.toBe(nudgeLine(path, "time"));
  });
});
