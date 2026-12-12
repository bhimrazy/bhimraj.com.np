import { CodeWalkthrough, Step } from "@/components/mdx/code-walkthrough";
import { Figure } from "@/components/mdx/figure";
import { LessonPre } from "./lesson-pre";

/**
 * Components available by name inside lesson `.mdx` files. Kept apart from
 * the blog's `mdxComponents` so neither route ships the other's figures.
 * Interactive lesson components (Playground, Exercise, Quiz, ...) go here
 * too, and read the lesson from `useLesson()`.
 */
export const lessonComponents = {
  pre: LessonPre,
  Figure,
  CodeWalkthrough,
  Step,
};
