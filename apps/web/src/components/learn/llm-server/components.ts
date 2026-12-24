import { Figure } from "@/components/mdx/figure";
import { LessonPre } from "../lesson-pre";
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
  FirstWordLab,
  OrderLab,
  SeatsLab,
  PiecesLab,
};
