import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { Caption } from "./caption";
import { FIGURES } from "./captions";
import { MergeStepperView } from "./merge-stepper-view";
import { SENTENCE, trainSteps } from "./model";

/** Lesson 3.5's trainer on the primer sentence, one merge at a time. */
export function MergeStepper({
  text = SENTENCE,
  merges = 4,
  label = FIGURES.MergeStepper.label,
  caption = FIGURES.MergeStepper.caption,
}: {
  text?: string;
  merges?: number;
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <MergeStepperView steps={trainSteps(text, merges)} />
    </Figure>
  );
}
