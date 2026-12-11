import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { rustCourse } from "../courses";
import { getOutline } from "../lessons";
import { Caption } from "./caption";
import { journeySegments } from "./journey";
import { JourneyStrip } from "./journey-strip";

/**
 * Text to Python package, one step per thing the learner's program makes.
 * Needs a course progress provider above it (lesson pages and the course
 * home have one); steps take colour from progress after hydration.
 */
export function TokenizerJourney({
  compact = false,
  label = "Where your tokenizer is going",
  caption = "Each stage takes the same sentence one step further. Finished steps fill in as you go.",
}: {
  /** No samples; for inside a lesson. */
  compact?: boolean;
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <JourneyStrip
        segments={journeySegments(getOutline(rustCourse))}
        compact={compact}
      />
    </Figure>
  );
}
