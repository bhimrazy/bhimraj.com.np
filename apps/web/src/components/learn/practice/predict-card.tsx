"use client";

import { type ReactNode, useId, useRef, useState } from "react";
import { saveItem } from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import { RunResultPanel } from "../run-result";
import { learnerLineCount } from "../runner/harness";
import { playgroundUrl, type RecordedOutput } from "../runner/playground";
import { useRunner, useRunPhase } from "../use-runner";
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
type Prediction = number | "unsure";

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
 * records the prediction and runs the code; the result panel and the
 * author's explanation (`children`) follow. A guess that misses is not an
 * error, so the reveal stays neutral. Gated once: a stored prediction opens
 * straight to the reveal, with Run.
 */
export function PredictCard({
  id,
  question,
  choices,
  answer,
  expect,
  fresh,
  code,
  codeView,
  recorded,
  children,
}: {
  id: string;
  question: string;
  choices: string[];
  answer: number;
  expect?: string;
  fresh?: boolean;
  /** The code, verbatim; what runs. */
  code: string;
  /** Shiki's rendering of `code`. */
  codeView: ReactNode;
  /** Shown when the Playground can't be reached. */
  recorded?: RecordedOutput;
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
  // True when the reveal follows a tap on this page, not a restore.
  const tapped = local !== null;
  const runner = useRunner({ fresh });
  const phase = useRunPhase(runner.running?.startedAt ?? null);
  const [spoken, setSpoken] = useState("");
  const after = useRef<HTMLDivElement>(null);
  const questionId = useId();

  const run = async () => {
    const context = { learnerLines: learnerLineCount(code), expect };
    const request = { code, tests: false };
    let outcome = await runner.run(request, context, { mode: "run", code });
    // Offline, rate limited, switched off: the reveal still needs a result.
    if (outcome?.view.kind === "unreachable" && recorded && !fresh) {
      outcome = await runner.run(request, context, {
        mode: "run",
        code,
        recorded,
      });
    }
    if (outcome) setSpoken(outcome.status);
  };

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
    run();
    // The buttons go away; move focus to what replaced them.
    requestAnimationFrame(() => after.current?.focus());
  };

  const actual = inlineCode(choices[answer]);

  return (
    <PracticeFrame
      label="Predict · a guess is fine"
      labelledBy={questionId}
      className="overflow-hidden"
    >
      <div
        data-practice-code
        className="border-site-border border-b dark:border-white/8"
      >
        {codeView}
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
          live={tapped}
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
      </div>

      {prediction !== null && (
        <div ref={after} tabIndex={-1} className={cn("outline-none", reveal)}>
          <RunResultPanel
            state={runner}
            idle={
              runner.running ? (
                <p className="text-site-text-secondary text-sm">{phase}</p>
              ) : (
                <button type="button" onClick={run} className={secondaryButton}>
                  Run it
                </button>
              )
            }
            actions={{
              onRetry: run,
              playgroundUrl: () => playgroundUrl(code),
              onCopy: () => {
                navigator.clipboard?.writeText(code).catch(() => {});
              },
            }}
            footer={
              runner.last &&
              !runner.running && (
                <button
                  type="button"
                  onClick={run}
                  className={cn(textButton, "mt-2")}
                >
                  Run it again
                </button>
              )
            }
          />
          <div
            className={cn(
              frameProse,
              "border-site-border border-t px-4 py-4 sm:px-6 dark:border-white/8",
            )}
          >
            {children}
          </div>
          <p aria-live="polite" className="sr-only">
            {spoken}
          </p>
        </div>
      )}
    </PracticeFrame>
  );
}
