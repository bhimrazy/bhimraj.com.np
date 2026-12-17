import { describe, expect, it } from "vitest";
import { contextTopic, isReason } from "@/lib/feedback-topics";

describe("contextTopic", () => {
  it("returns the lesson topic under /learn/", () => {
    expect(contextTopic("/learn/rust/ownership")).toBe("This lesson");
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
