"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { saveItem } from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import {
  frameProse,
  PracticeFrame,
  reveal,
  secondaryButton,
  textButton,
  Verdict,
} from "./frame";
import { inlineCode } from "./inline-code";

/** A choice's index, or "unsure" for "Not sure, show me". */
export type Prediction = number | "unsure";

type PredictState = {
  /** Null until the learner predicts (or a stored prediction loads). */
  prediction: Prediction | null;
  /** True when the reveal follows a tap on this page, not a restore. */
  fresh: boolean;
};

const PredictContext = createContext<PredictState | null>(null);

/**
 * For the `result` slot: whether and how the learner predicted. A runner can
 * start its run when `prediction` turns non-null with `fresh` set.
 * @public Used by the runner's Predict result (PR 2).
 */
export function usePredict(): PredictState {
  const value = useContext(PredictContext);
  if (!value) throw new Error("usePredict needs a <Predict>");
  return value;
}

export function storedPrediction(
  answer: string | undefined,
  choices: number,
): Prediction | null {
  if (!answer) return null;
  if (answer === "unsure") return "unsure";
  const n = Number(answer);
  // Out of range when choices were edited after the learner answered.
  return Number.isInteger(n) && n >= 0 && n < choices ? n : null;
}

/**
 * The code, then the question with its choices where Run would be. One tap
 * records the prediction and reveals what happens: `result` (the program's
 * output) and `children` (the author's explanation). A guess that misses
 * is not an error, so the reveal stays neutral. Gated once: a stored
 * prediction opens straight to the reveal.
 */
export function PredictCard({
  id,
  question,
  choices,
  answer,
  code,
  result,
  children,
}: {
  id: string;
  question: string;
  choices: string[];
  answer: number;
  /** The rendered code block. */
  code: ReactNode;
  /** What running the code shows; rendered after the prediction. */
  result?: ReactNode;
  children?: ReactNode;
}) {
  const { course } = useLesson();
  const { items, report } = useCourseProgress();
  const stored = items[id];
  const [local, setLocal] = useState<Prediction | null>(null);
  const prediction =
    local ??
    (stored?.kind === "predict"
      ? storedPrediction(stored.answer, choices.length)
      : null);
  const fresh = local !== null;
  const after = useRef<HTMLDivElement>(null);
  const questionId = useId();

  const predict = (choice: Prediction) => {
    const unsure = choice === "unsure";
    const correct = choice === answer;
    setLocal(choice);
    saveItem({
      course,
      item: id,
      kind: "predict",
      state: unsure ? "answered" : correct ? "correct" : "wrong",
      attempt: true,
      answer: String(choice),
      ...(unsure && { revealed: true }),
    }).catch(report); // The reveal still works, unsaved.
    if (!stored?.attempts) {
      capture("course_answer", {
        course,
        item: id,
        kind: "predict",
        correct,
        ...(unsure && { revealed: true }),
      });
    }
    // The buttons go away; move focus to what replaced them.
    requestAnimationFrame(() => after.current?.focus());
  };

  const context = useMemo(() => ({ prediction, fresh }), [prediction, fresh]);
  const actual = inlineCode(choices[answer]);

  return (
    <PredictContext.Provider value={context}>
      <PracticeFrame
        label="Predict · a guess is fine"
        labelledBy={questionId}
        className="overflow-hidden"
      >
        <div
          data-practice-code
          className="border-site-border border-b dark:border-white/8"
        >
          {code}
        </div>
        <div className="px-4 pt-4 pb-5 sm:px-6">
          <p
            id={questionId}
            className="text-pretty font-medium text-site-text leading-snug [&_code]:text-[0.85em]"
          >
            {inlineCode(question)}
          </p>

          {prediction === null ? (
            <fieldset
              aria-labelledby={questionId}
              className="m-0 mt-4 flex min-w-0 flex-col gap-2 border-0 p-0 sm:flex-row sm:flex-wrap sm:items-center"
            >
              {choices.map((choice, i) => (
                <button
                  // biome-ignore lint/suspicious/noArrayIndexKey: choices are fixed authored strings
                  key={i}
                  type="button"
                  onClick={() => predict(i)}
                  className={cn(
                    secondaryButton,
                    "h-auto min-h-11 justify-start whitespace-normal py-2 text-left font-normal [&_code]:text-[0.85em]",
                  )}
                >
                  {inlineCode(choice)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => predict("unsure")}
                className={cn(textButton, "sm:ml-2")}
              >
                Not sure, show me
              </button>
            </fieldset>
          ) : null}

          {/* Rendered (empty) before the prediction, so screen readers announce it. */}
          <Verdict
            live={fresh}
            className="mt-3 text-pretty text-site-text-secondary text-sm leading-relaxed [&_code]:text-[0.85em]"
          >
            {prediction === null ? null : prediction === "unsure" ? (
              <>
                What happens:{" "}
                <span className="font-medium text-site-text">{actual}</span>
              </>
            ) : (
              <>
                <span className="block">
                  You predicted:{" "}
                  <span className="text-site-text">
                    {inlineCode(choices[prediction] ?? "")}
                  </span>
                </span>
                <span className="block">
                  What happens:{" "}
                  <span className="font-medium text-site-text">{actual}</span>
                  {prediction === answer && " That's what you predicted."}
                </span>
              </>
            )}
          </Verdict>

          {prediction === null && (
            <noscript>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-site-text-secondary">
                  Reveal what happens
                </summary>
                <p className="mt-2 mb-3 font-medium text-site-text">{actual}</p>
                <div className={frameProse}>{children}</div>
              </details>
            </noscript>
          )}

          {prediction !== null && (
            <div
              ref={after}
              tabIndex={-1}
              className={cn("mt-4 space-y-4 outline-none", reveal)}
            >
              {result}
              <div className={frameProse}>{children}</div>
            </div>
          )}
        </div>
      </PracticeFrame>
    </PredictContext.Provider>
  );
}
