/**
 * Figures as text, for "Copy as Markdown" and the tutor prompt, so a
 * sentence that leads into a figure still has something after it.
 */
import { FIGURES } from "./captions";
import { E0384_OUTPUT } from "./error-parts";
import { JOURNEY_STEPS } from "./journey-steps";
import {
  DEMO_SENTENCE,
  mergeStepsText,
  SENTENCE,
  tokenizeViews,
  trainSteps,
} from "./model";

type Name = keyof typeof FIGURES;

const isFigure = (name: string): name is Name => Object.hasOwn(FIGURES, name);

/** What the figure shows, beyond its caption. */
function body(name: Name, prop: (name: string) => unknown): string {
  switch (name) {
    case "ErrorAnatomy":
      return `\`\`\`text\n${E0384_OUTPUT}\n\`\`\``;
    case "TokenizerJourney":
      return JOURNEY_STEPS.map((s) => s.label).join(" → ");
    case "TokenizeDemo": {
      const text = prop("text");
      const sentence = typeof text === "string" ? text : DEMO_SENTENCE;
      const { bpe } = tokenizeViews(sentence);
      const ids = bpe.pieces.map((p) => p.id).join(", ");
      return `"${sentence}" becomes the ids [${ids}]. ${bpe.note.replaceAll("\u00a0", " ")}`;
    }
    case "MergeStepper": {
      const text = prop("text");
      const merges = prop("merges");
      return mergeStepsText(
        trainSteps(
          typeof text === "string" ? text : SENTENCE,
          typeof merges === "number" ? merges : 4,
        ),
      );
    }
    default:
      return "";
  }
}

/**
 * A lesson figure by its JSX name, or undefined for anything else. `prop`
 * reads one of the element's attributes.
 */
export function figureMarkdown(
  name: string,
  prop: (name: string) => unknown,
): string | undefined {
  if (!isFigure(name)) return undefined;
  const str = (key: "label" | "caption") => {
    const value = prop(key);
    return typeof value === "string" ? value : FIGURES[name][key];
  };
  return [`**Figure: ${str("label")}.** ${str("caption")}`, body(name, prop)]
    .filter(Boolean)
    .join("\n\n");
}
