import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { rustCourse } from "../courses";
import { getOutline } from "../lessons";
import { Caption } from "./caption";
import { FIGURES } from "./captions";
import { journeySegments } from "./journey";
import { JourneyStrip } from "./journey-strip";

/**
 * Text to Python package, one step per thing the learner's program makes.
 * Needs a course progress provider above it (lesson pages have one); steps
 * take colour from progress after hydration.
 */
export function TokenizerJourney({
  label = FIGURES.TokenizerJourney.label,
  caption = FIGURES.TokenizerJourney.caption,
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
