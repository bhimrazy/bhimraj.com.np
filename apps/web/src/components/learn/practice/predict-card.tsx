"use client";

import { type ReactNode, useCallback, useId, useRef, useState } from "react";
import { saveItem } from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { CodeEditor } from "../editor/code-editor";
import type { EditorHandle } from "../editor/codemirror";
import { useCourseProgress, useLesson } from "../lesson-provider";
import { RunResultPanel } from "../run-result";
import { learnerLineCount } from "../runner/harness";
import { playgroundUrl, type RecordedOutput } from "../runner/playground";
import { useRunner, useRunPhase } from "../use-runner";
import { frameProse, PracticeFrame, reveal, Verdict } from "./frame";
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
 * straight to the reveal, with Run. After the reveal the code is an editor
 * to try the fix in; edits are never saved or graded.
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
  /** Shiki's `<code>` for `code`, with line numbers by CSS. */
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
  const editor = useRef<EditorHandle | null>(null);
  const current = useRef(code);
  const [edited, setEdited] = useState(false);

  const run = async () => {
    if (runner.running) return;
    const source = current.current;
    const context = { learnerLines: learnerLineCount(source), expect };
    const request = { code: source, tests: false };
    let outcome = await runner.run(request, context, {
      mode: "run",
      code: source,
    });
    // Offline, rate limited, switched off: the reveal still needs a result.
    if (
      outcome?.view.kind === "unreachable" &&
      recorded &&
      !fresh &&
      source === code
    ) {
      outcome = await runner.run(request, context, {
        mode: "run",
        code: source,
        recorded,
      });
    }
    if (outcome) setSpoken(outcome.status);
  };

  const { edited: runnerEdited } = runner;
  const onChange = useCallback(
    (next: string) => {
      current.current = next;
      runnerEdited(next);
      setEdited(next !== code);
    },
    [runnerEdited, code],
  );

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
      label="Predict"
      note="a guess is fine"
      title={inlineCode(question)}
      labelledBy={questionId}
      className="overflow-hidden"
    >
      <div
        data-practice-code
        className="border-b border-site-border dark:border-white/8"
      >
        {prediction === null ? (
          <div className="lesson-code">
            <pre
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be focusable to scroll by keyboard.
              tabIndex={0}
              className={cn(
                "shiki lesson-code-static",
                focusRing,
                "focus-visible:-outline-offset-2",
              )}
            >
              {codeView}
            </pre>
          </div>
        ) : (
          <CodeEditor
            staticCode={codeView}
            initialCode={() => current.current}
            label="Rust code, yours to edit"
            onReady={(handle) => {
              editor.current = handle;
            }}
            onChange={onChange}
            onRun={run}
          />
        )}
      </div>
      <div className="px-4 pt-4 pb-5 sm:px-5">
        <p
          id={questionId}
          className="leading-snug font-medium text-pretty text-site-text [&_code]:text-[0.85em]"
        >
          {inlineCode(question)}
        </p>

        {prediction === null ? (
          <fieldset
            aria-labelledby={questionId}
            className="m-0 mt-4 flex min-w-0 flex-col gap-2 border-0 p-0 sm:flex-row sm:flex-wrap sm:items-center"
          >
            {choices.map((choice, i) => (
              <Button
                // eslint-disable-next-line react/no-array-index-key -- choices are fixed authored strings
                key={i}
                type="button"
                onClick={() => predict(i)}
                variant="outline-strong"
                size="touch-wrap"
                className="justify-start text-left font-normal [&_code]:text-[0.85em]"
              >
                {/* One flex item, so text and code wrap as one line. */}
                <span>{inlineCode(choice)}</span>
              </Button>
            ))}
            <Button
              type="button"
              onClick={() => predict("unsure")}
              variant="underline"
              size="inline"
              className="sm:ml-2"
            >
              Not sure, show me
            </Button>
          </fieldset>
        ) : null}

        {/* Rendered (empty) before the prediction, so screen readers announce it. */}
        <Verdict
          live={tapped}
          className="mt-3 text-sm leading-relaxed text-pretty text-site-text-secondary [&_code]:text-[0.85em]"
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
                {prediction === answer && (
                  <>
                    {/[.!?]$/.test(choices[answer]) ? " " : ". "}
                    That's what you predicted.
                  </>
                )}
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
                <p className="text-sm text-site-text-secondary">{phase}</p>
              ) : (
                <Button
                  type="button"
                  onClick={run}
                  variant="outline-strong"
                  size="touch"
                >
                  Run it
                </Button>
              )
            }
            onGoToLine={(line, column) => editor.current?.goTo(line, column)}
            actions={{
              onRetry: run,
              playgroundUrl: () => playgroundUrl(current.current),
              onCopy: () => {
                navigator.clipboard?.writeText(current.current).catch(() => {});
              },
            }}
            footer={
              runner.last &&
              !runner.running && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Button
                    type="button"
                    onClick={run}
                    variant={edited ? "outline-strong" : "underline"}
                    size={edited ? "touch" : "inline"}
                  >
                    {edited ? "Run your change" : "Run it again"}
                  </Button>
                  {edited ? (
                    <Button
                      type="button"
                      variant="underline"
                      size="inline"
                      onClick={() => editor.current?.replace(code)}
                    >
                      Back to the original
                    </Button>
                  ) : (
                    <p className="text-sm text-site-text-tertiary">
                      You can edit the code above and run it. Your guess stays
                      as it was.
                    </p>
                  )}
                </div>
              )
            }
          />
          <div
            className={cn(
              frameProse,
              "border-t border-site-border px-4 py-4 sm:px-5 dark:border-white/8",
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
