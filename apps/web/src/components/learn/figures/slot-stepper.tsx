import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { Caption } from "./caption";
import { slotSteps, VOTES } from "./model";
import { SlotStepperView } from "./slot-stepper-view";

/** Lesson 2's counting line, one vote at a time. */
export function SlotStepper({
  votes = VOTES,
  label = "One vote at a time",
  caption = "entry finds the slot, or_insert(0) fills it only when it is new, and += 1 changes the number in it.",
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
