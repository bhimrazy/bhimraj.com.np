import { describe, expect, it } from "vitest";
import { cleanLectureTitle, titleDate } from "../src/titles";

// Real titles from the course playlists this package syncs.
const cases: [string, ReturnType<typeof cleanLectureTitle>][] = [
  [
    "Stanford CME295 Transformers & LLMs | Autumn 2026 | Lecture 1 - Transformers",
    { title: "Transformers", number: 1, speakers: null },
  ],
  [
    "AI Costs: Tokens, Energy, Model Choice & API Keys | Stanford CS193T Lecture 7 with Cynthia Bailey",
    {
      title: "AI Costs: Tokens, Energy, Model Choice & API Keys",
      number: 7,
      speakers: "Cynthia Bailey",
    },
  ],
  [
    "Terminal-Bench: Evaluating AI Agents | Stanford CS329Z Guest Lecture with Alex Shaw & Ryan Marten",
    {
      title: "Terminal-Bench: Evaluating AI Agents",
      number: null,
      speakers: "Alex Shaw & Ryan Marten",
    },
  ],
  [
    "Stanford CS153 Frontier Systems | Teaching AI to Touch Atoms",
    { title: "Teaching AI to Touch Atoms", number: null, speakers: null },
  ],
  [
    "EfficientML.ai Lecture 19 - Lec19-Distributed-Training (Part I) (MIT 6.5940 Fall 2026)",
    { title: "Distributed Training (Part I)", number: 19, speakers: null },
  ],
  [
    "EfficientML.ai Lecture 18 - Diffusion Model (Part II) (MIT 6.5940 Fall 2026)",
    { title: "Diffusion Model (Part II)", number: 18, speakers: null },
  ],
  [
    "CMU Advanced NLP Spring 2026 (10): Akari Asai - Retrieval, RAG, and Deep Research",
    {
      title: "Akari Asai - Retrieval, RAG, and Deep Research",
      number: 10,
      speakers: null,
    },
  ],
  [
    "CMU AI Agents 2026: 14. Lessons from Building OpenHands",
    { title: "Lessons from Building OpenHands", number: 14, speakers: null },
  ],
  [
    "MIT 6.S184: Flow Matching and Diffusion Models - Lecture 03A - Score Functions (2026)",
    { title: "Score Functions", number: 3, speakers: null },
  ],
  [
    "Lecture-8-Visual-Language Models Introduction Part-IV",
    {
      title: "Visual-Language Models Introduction Part-IV",
      number: 8,
      speakers: null,
    },
  ],
  [
    "Paper - VGGT - 04062026",
    { title: "Paper - VGGT", number: null, speakers: null },
  ],
];

describe("cleanLectureTitle", () => {
  it.each(cases)("%s", (raw, expected) => {
    expect(cleanLectureTitle(raw)).toEqual(expected);
  });

  it("keeps the whole title when every segment looks like branding", () => {
    expect(cleanLectureTitle("Stanford Spring Lecture").title).toBe(
      "Stanford Spring Lecture",
    );
  });

  it("leaves a plain title alone", () => {
    expect(cleanLectureTitle("Let's build GPT: from scratch")).toEqual({
      title: "Let's build GPT: from scratch",
      number: null,
      speakers: null,
    });
  });
});

describe("titleDate", () => {
  it("reads a trailing MMDDYYYY class date", () => {
    expect(titleDate("Transformers - 02042026")).toBe("2026-02-04");
    expect(titleDate("Paper - Nav WMs - 04222026")).toBe("2026-04-22");
  });

  it("ignores titles without one, or with an impossible date", () => {
    expect(titleDate("Lecture 1 - Introduction")).toBeNull();
    expect(titleDate("Paper - X - 13012026")).toBeNull();
    expect(titleDate("Let's reproduce GPT-2 (124M)")).toBeNull();
  });
});
