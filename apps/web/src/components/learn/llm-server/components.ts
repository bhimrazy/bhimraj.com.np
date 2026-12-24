import { Figure } from "@/components/mdx/figure";
import { Hint, Hints } from "../code-blocks";
import { LessonPre } from "../lesson-pre";
import { Files, Terminal } from "../local-blocks";
import { Explain } from "../practice/explain";
import { Code } from "../practice/inline-code";
import { Quiz } from "../practice/quiz";
import { FirstWordLab } from "./first-word-lab";
import { OrderLab } from "./order-lab";
import { PiecesLab } from "./pieces-lab";
import { SeatsLab } from "./seats-lab";

/** Components by name for this course's `.mdx`; the Rust course has its own map. */
export const llmServerComponents = {
  pre: LessonPre,
  code: Code,
  Figure,
  Quiz,
  Explain,
  Hint,
  Hints,
  Terminal,
  Files,
  FirstWordLab,
  OrderLab,
  SeatsLab,
  PiecesLab,
};
