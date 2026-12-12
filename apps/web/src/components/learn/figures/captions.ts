/**
 * Each figure's default label and caption. Kept apart from the components
 * so the Markdown export can use them without React.
 */
export const FIGURES = {
  CheckFlow: {
    label: "How a check tests your function",
    caption:
      "A test calls your function with a small input and compares your result with the expected value.",
  },
  ErrorAnatomy: {
    label: "Anatomy of a compiler error",
    caption:
      "The first three parts are in every error; the suggestion appears when the compiler has one. Read it from the top.",
  },
  SlotStepper: {
    label: "One vote at a time",
    caption:
      "entry finds the slot, or_insert(0) fills it only when it is new, and += 1 changes the number in it.",
  },
  SortSteps: {
    label: "Sort, reverse, truncate",
    caption:
      "With the count first, sort() orders the tuples by count, then by word. reverse() puts the biggest count first, and truncate keeps the top.",
  },
  TokenizeDemo: {
    label: "What a tokenizer does",
    caption:
      'A tiny byte-pair encoder. It learned four merges from the sentence "the cat sat on the mat and the dog sat too" and applies them to the bytes of this text. Real tokenizers learn tens of thousands of merges from far more text.',
  },
  TokenizerJourney: {
    label: "Where your tokenizer is going",
    caption:
      "The stages that change what your tokenizer makes; stages 5 and 6 (saving, speed) are left out. Finished steps fill in as you go.",
  },
} as const;
