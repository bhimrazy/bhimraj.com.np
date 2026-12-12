import type { ReactNode } from "react";
import { shikiCode } from "../code-blocks";
import { hangingIndent } from "../editor/hanging-indent";
import { recordedOutput } from "../recorded-outputs";
import { takeFirstCode } from "./code-children";
import { PredictCard } from "./predict-card";

/**
 * `<Predict>`: one ```rust fence, then the author's reveal prose.
 * `remarkLessonCode` puts the fence's raw text on `code`; the fence itself
 * stays as a child for Shiki. Server side so the recorded output (the
 * offline fallback) is looked up at build time.
 */
export function Predict({
  id,
  question,
  choices,
  answer,
  expect,
  fresh,
  code: source,
  children,
}: {
  id: string;
  question: string;
  choices: string[];
  answer: number;
  /** The error code this block is about, e.g. "E0384". */
  expect?: string;
  /** Output differs between runs (HashMap order): always run, never recorded. */
  fresh?: boolean;
  /** Set by `remarkLessonCode`. */
  code?: string;
  children: ReactNode;
}) {
  const { code, rest } = takeFirstCode(children);
  if (!code || source === undefined) {
    throw new Error(
      `<Predict id="${id}"> needs one \`\`\`rust fence (and remarkLessonCode in the lesson MDX options).`,
    );
  }
  if (answer < 0 || answer >= choices.length) {
    throw new Error(`<Predict id="${id}"> answer ${answer} is not a choice.`);
  }
  return (
    <PredictCard
      id={id}
      question={question}
      choices={choices}
      answer={answer}
      expect={expect}
      fresh={fresh}
      code={source}
      codeView={hangingIndent(shikiCode([code]) ?? code)}
      recorded={fresh ? undefined : recordedOutput(source)}
    >
      {rest}
    </PredictCard>
  );
}
