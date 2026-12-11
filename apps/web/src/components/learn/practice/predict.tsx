import type { ReactNode } from "react";
import { codeText, takeFirstCode } from "./code-children";
import { PredictCard } from "./predict-card";
import { findRecordedOutput } from "./recorded-output";
import { RecordedResult } from "./recorded-result";

/**
 * `<Predict>`: one ```rust fence, then the author's reveal prose. Server
 * side so the code stays Shiki HTML and the recorded output is looked up at
 * build time; the choices and the reveal are `PredictCard`.
 */
export function Predict({
  id,
  question,
  choices,
  answer,
  expect,
  code: source,
  children,
}: {
  id: string;
  question: string;
  choices: string[];
  answer: number;
  /** The error code this block is about, e.g. "E0384". */
  expect?: string;
  /** The raw code, when the lesson's remark plugin provides it. */
  code?: string;
  children: ReactNode;
}) {
  const { code, rest } = takeFirstCode(children);
  if (!code) throw new Error(`<Predict id="${id}"> needs a code fence.`);
  if (answer < 0 || answer >= choices.length) {
    throw new Error(`<Predict id="${id}"> answer ${answer} is not a choice.`);
  }
  const recorded = findRecordedOutput(
    source ?? codeText(code).replace(/\n$/, ""),
  );
  return (
    <PredictCard
      id={id}
      question={question}
      choices={choices}
      answer={answer}
      code={code}
      result={
        recorded ? <RecordedResult output={recorded} expect={expect} /> : null
      }
    >
      {rest}
    </PredictCard>
  );
}
