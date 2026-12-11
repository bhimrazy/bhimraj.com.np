import type { ComponentPropsWithoutRef } from "react";
import { CodeWalkthrough, Step } from "@/components/mdx/code-walkthrough";
import { CopyButton } from "@/components/mdx/copy-button";
import { Figure } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import { Exercise, Hint, Playground } from "./code-blocks";
import * as figures from "./figures";
import { Compare } from "./practice/compare";
import { Explain } from "./practice/explain";
import { Predict } from "./practice/predict";
import { Quiz } from "./practice/quiz";
import { Warmup } from "./practice/warmup";

/**
 * Code blocks get a copy button, as on the blog. Out of the tab order (the
 * copy button is the stop), so a lesson's many snippets don't stand between
 * one runnable block and the next.
 */
function Pre({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  return (
    <pre className={cn("group relative", className)} {...props} tabIndex={-1}>
      {children}
      <CopyButton />
    </pre>
  );
}

/**
 * Components available by name inside lesson `.mdx` files. Kept apart from
 * the blog's `mdxComponents` so neither route ships the other's figures.
 * Interactive ones read the lesson from `useLesson()`.
 */
export const lessonComponents = {
  pre: Pre,
  Figure,
  CodeWalkthrough,
  Step,
  Playground,
  Exercise,
  Hint,
  Quiz,
  Predict,
  Warmup,
  Explain,
  Compare,
  ...figures,
};
