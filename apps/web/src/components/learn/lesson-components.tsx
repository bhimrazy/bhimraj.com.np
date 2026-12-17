import { CodeWalkthrough, Step } from "@/components/mdx/code-walkthrough";
import { Figure } from "@/components/mdx/figure";
import { Exercise, Hint, Hints, Playground } from "./code-blocks";
import * as figures from "./figures";
import { LessonPre } from "./lesson-pre";
import { Files, Terminal } from "./local-blocks";
import { Compare } from "./practice/compare";
import { Explain } from "./practice/explain";
import { Code } from "./practice/inline-code";
import { Predict } from "./practice/predict";
import { Quiz } from "./practice/quiz";
import { Warmup } from "./practice/warmup";

/**
 * Components available by name inside lesson `.mdx` files. Kept apart from
 * the blog's `mdxComponents` so neither route ships the other's figures.
 * Interactive ones read the lesson from `useLesson()`.
 */
export const lessonComponents = {
  pre: LessonPre,
  code: Code,
  Figure,
  CodeWalkthrough,
  Step,
  Playground,
  Exercise,
  Hint,
  Hints,
  Quiz,
  Predict,
  Warmup,
  Explain,
  Compare,
  Terminal,
  Files,
  ...figures,
};
