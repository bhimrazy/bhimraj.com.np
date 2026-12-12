import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { Caption } from "./caption";
import { FIGURES } from "./captions";
import { slotSteps, VOTES } from "./model";
import { SlotStepperView } from "./slot-stepper-view";

/** Lesson 2's counting line, one vote at a time. */
export function SlotStepper({
  votes = VOTES,
  label = FIGURES.SlotStepper.label,
  caption = FIGURES.SlotStepper.caption,
}: {
  /** Space-separated, like the lesson's `votes` string. */
  votes?: string;
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <SlotStepperView steps={slotSteps(votes)} />
    </Figure>
  );
}
