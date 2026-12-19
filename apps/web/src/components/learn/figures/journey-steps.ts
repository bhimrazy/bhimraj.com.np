/**
 * The journey's steps, without the progress code, so the Markdown export
 * can read them. Stage 1 steps name their lessons; later stages use the whole stage.
 * Stages 5 and 6 change how the tokenizer is kept and how fast it runs,
 * not what it makes, so they have no step.
 */
export const JOURNEY_STEPS: {
  id: string;
  label: string;
  stage: number;
  lessons?: string[];
}[] = [
  { id: "text", label: "text", stage: 1, lessons: [] },
  { id: "words", label: "words", stage: 1, lessons: ["first-run"] },
  { id: "counts", label: "counts", stage: 1, lessons: ["count-words"] },
  {
    id: "top",
    label: "top 5",
    stage: 1,
    lessons: ["sort-counts", "first-function"],
  },
  { id: "ids", label: "token ids", stage: 2 },
  { id: "merges", label: "merged pairs", stage: 3 },
  { id: "tokenizer", label: "Tokenizer", stage: 4 },
  { id: "python", label: "Python package", stage: 7 },
];
