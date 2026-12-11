import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { rustCourse } from "../courses";
import { getOutline } from "../lessons";
import { Caption } from "./caption";
import { journeySegments } from "./journey";
import { JourneyStrip } from "./journey-strip";

/**
 * Text to Python package, one step per thing the learner's program makes.
 * Needs a course progress provider above it (lesson pages have one); steps
 * take colour from progress after hydration.
 */
export function TokenizerJourney({
  label = "Where your tokenizer is going",
  caption = "The stages that change what your tokenizer makes; stages 5 and 6 (saving, speed) are left out. Finished steps fill in as you go.",
}: {
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <JourneyStrip segments={journeySegments(getOutline(rustCourse))} />
    </Figure>
  );
}
