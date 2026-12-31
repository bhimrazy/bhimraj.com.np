import { describe, expect, it } from "vitest";
import { RATINGS } from "@/components/learn/rating";
import {
  emailTopic,
  followUp,
  greeting,
  threadFrom,
} from "@/lib/feedback-chat";

const LESSON = "/learn/rust/sort-counts";
const POST = "/blog/developer-security-field-guide";

describe("the chat after an answer at the end of a lesson", () => {
  it("repeats the question and the answer, then replies to that answer", () => {
    expect(threadFrom("lesson:yes")).toMatchObject({
      hello: "Was this lesson clear?",
      said: "Yes",
      topic: "This lesson",
    });
  });

  it("asks what was unclear only when something was", () => {
    expect(threadFrom("lesson:yes")?.followUp).not.toMatch(/unclear|wrong/i);
    expect(threadFrom("lesson:not-quite")?.followUp).toMatch(/unclear/);
  });

  it("has a reply for every answer", () => {
    for (const [question, { choices }] of Object.entries(RATINGS))
      for (const { value } of choices)
        expect(threadFrom(`${question}:${value}`)?.followUp).toBeTruthy();
  });

  it("ignores a value it doesn't know", () => {
    for (const value of [undefined, "", "lesson", "lesson:maybe", "x:yes"])
      expect(threadFrom(value)).toBeNull();
  });
});

describe('the chat from "send me your numbers"', () => {
  it("asks for the numbers, not for a problem", () => {
    expect(threadFrom("numbers")?.followUp).toContain("compare.py");
  });
});

describe("the chat without an answer", () => {
  it("greets by the page", () => {
    expect(greeting(LESSON)).toContain("this lesson");
    expect(greeting(POST)).toContain("this post");
    expect(greeting("/")).toContain("What brought you by");
  });

  it("asks which post only away from a post", () => {
    expect(followUp("A blog post", "/about")).toContain("Which post?");
    expect(followUp("A blog post", POST)).not.toContain("Which post?");
  });
});

describe("the topic in the email", () => {
  it("carries the answer and the page", () => {
    expect(emailTopic("This lesson", threadFrom("lesson:yes"), LESSON)).toBe(
      "This lesson (Was this lesson clear? Yes): /learn/rust/sort-counts",
    );
  });

  it("names the page only when the topic is about it", () => {
    expect(emailTopic("This lesson", null, LESSON)).toBe(
      "This lesson: /learn/rust/sort-counts",
    );
    expect(emailTopic("Just curious", null, LESSON)).toBe("Just curious");
    expect(emailTopic("", { hello: "Say hi?" }, "/")).toBe("");
  });
});
