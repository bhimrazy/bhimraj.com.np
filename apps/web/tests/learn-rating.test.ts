import { beforeEach, describe, expect, it } from "vitest";
import { isRated, RATINGS, rememberRated } from "@/components/learn/rating";
import { isReason } from "@/lib/feedback-topics";

const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  globalThis.localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  } as unknown as Storage;
});

describe("the question at the end of a lesson", () => {
  it("is asked once per lesson", () => {
    expect(isRated("learn/rust", "sort-counts")).toBe(false);
    rememberRated("learn/rust", "sort-counts");
    expect(isRated("learn/rust", "sort-counts")).toBe(true);
    expect(isRated("learn/rust", "first-function")).toBe(false);
  });

  it("keeps earlier lessons when another is rated", () => {
    rememberRated("learn/rust", "first-run");
    rememberRated("learn/rust", "sort-counts");
    expect(isRated("learn/rust", "first-run")).toBe(true);
  });

  it("is asked again when what was saved can't be read", () => {
    saved.set("learn_rated_v1", "{broken");
    expect(isRated("learn/rust", "first-run")).toBe(false);
  });

  it("opens the chat on a topic the chat knows", () => {
    for (const { topic } of Object.values(RATINGS))
      expect(isReason(topic)).toBe(true);
  });
});
