"use client";

import { CheckIcon, Cross2Icon } from "@radix-ui/react-icons";
import { type ReactNode, useId, useRef, useState } from "react";
import { saveItem } from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import {
  frameProse,
  kicker,
  PracticeFrame,
  primaryButton,
  reveal,
  textButton,
  Verdict,
} from "./frame";
import { inlineCode } from "./inline-code";
import {
  checkAnswer,
  freshRound,
  type QuizRound,
  roundFromStored,
} from "./quiz-logic";
import { useInWarmup } from "./warmup-frame";

/**
 * A single-choice question. Radios to choose, a separate Check button to
 * commit (so arrow keys can browse), one retry when there are three or more
 * choices, then the explanation (`children`), right or wrong.
 */
export function Quiz({
  id,
  question,
  choices,
  answer,
  children,
}: {
  id: string;
  question: string;
  choices: string[];
  /** Index into `choices`. */
  answer: number;
  /** Why the answer is right; shown once answered. */
  children?: ReactNode;
}) {
  const { course } = useLesson();
  const { items } = useCourseProgress();
  const stored = items[id];
  // null: follow what's stored (it loads after the first render).
  const [local, setLocal] = useState<QuizRound | null>(null);
  const round = local ?? roundFromStored(stored, answer, choices.length);
  const firstTry = useRef(true);
  const why = useRef<HTMLDivElement>(null);
  const inWarmup = useInWarmup();
  const legendId = useId();

  const { phase, picked, missed } = round;
  const done = phase === "done";
  const right = done && picked === answer;
  const canCheck = !done && picked !== null && !missed.includes(picked);

  const finish = (next: QuizRound) => {
    setLocal(next);
    // The Check button goes away; the explanation is what to read next.
    requestAnimationFrame(() => why.current?.focus());
  };

  const check = () => {
    if (!canCheck) return;
    const next = checkAnswer(round, answer, choices.length);
    const correct = next.picked === answer;
    saveItem({
      course,
      item: id,
      kind: "quiz",
      state: correct ? "correct" : "wrong",
      attempt: true,
      answer: String(next.picked),
      ...(next.phase === "done" && !correct && { revealed: true }),
    }).catch(() => {}); // No storage: the question still works, unsaved.
    if (firstTry.current && !stored?.attempts) {
      capture("course_answer", { course, item: id, kind: "quiz", correct });
    }
    firstTry.current = false;
    if (next.phase === "done") finish(next);
    else setLocal(next);
  };

  const showAnswer = () => {
    const last = missed.at(-1) ?? null;
    saveItem({
      course,
      item: id,
      kind: "quiz",
      state: "wrong",
      revealed: true,
    }).catch(() => {});
    finish({ phase: "done", picked: last, missed });
  };

  const verdict =
    phase === "retry" ? (
      "Not quite. Try once more, or show the answer."
    ) : !done ? null : right ? (
      "Right."
    ) : (
      <>
        Not quite. The answer is:{" "}
        <span className="font-medium">{inlineCode(choices[answer])}</span>
      </>
    );

  const body = (
    <div
      className={cn(inWarmup ? "px-4 py-5 sm:px-6" : "px-4 pt-4 pb-5 sm:px-6")}
    >
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend
          id={legendId}
          className="float-left mb-4 w-full text-pretty font-medium text-site-text leading-snug [&_code]:text-[0.85em]"
        >
          {inlineCode(question)}
        </legend>
        <div className="clear-both space-y-2">
          {choices.map((choice, i) => (
            <Choice
              // biome-ignore lint/suspicious/noArrayIndexKey: choices are fixed authored strings
              key={i}
              name={id}
              checked={picked === i}
              disabled={done}
              onSelect={() => setLocal({ ...round, picked: i })}
              mark={
                done && i === answer
                  ? picked === answer
                    ? "right"
                    : "answer"
                  : missed.includes(i)
                    ? "missed"
                    : null
              }
            >
              {inlineCode(choice)}
            </Choice>
          ))}
        </div>
      </fieldset>

      <Verdict
        live={local !== null}
        className="mt-3 text-pretty text-site-text text-sm"
      >
        {verdict}
      </Verdict>

      {!done && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button
            type="button"
            onClick={check}
            aria-disabled={!canCheck}
            className={cn(
              primaryButton,
              "aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-site-accent",
            )}
          >
            Check answer
          </button>
          {phase === "retry" && (
            <button type="button" onClick={showAnswer} className={textButton}>
              Show the answer
            </button>
          )}
        </div>
      )}

      {done && (
        <>
          <div
            ref={why}
            tabIndex={-1}
            className={cn(
              "mt-5 border-site-border border-t pt-4 outline-none dark:border-white/8",
              reveal,
            )}
          >
            <p className={cn(kicker, "mb-2 text-site-text-tertiary")}>Why</p>
            <div className={frameProse}>{children}</div>
          </div>
          <button
            type="button"
            onClick={() => setLocal(freshRound)}
            className={cn(textButton, "mt-2")}
          >
            Answer again
          </button>
        </>
      )}
    </div>
  );

  if (inWarmup) {
    return (
      <div className="border-site-border border-t first:border-t-0 dark:border-white/8">
        {body}
      </div>
    );
  }
  return (
    <PracticeFrame label="Question" labelledBy={legendId}>
      {body}
    </PracticeFrame>
  );
}

type Mark = "right" | "answer" | "missed" | null;

const MARKS: Record<Exclude<Mark, null>, { icon: ReactNode; text: string }> = {
  right: {
    icon: <CheckIcon aria-hidden className="size-4 text-site-success" />,
    text: "Right",
  },
  answer: {
    icon: <CheckIcon aria-hidden className="size-4 text-site-success" />,
    text: "The answer",
  },
  missed: {
    icon: (
      <Cross2Icon aria-hidden className="size-4 text-site-text-secondary" />
    ),
    text: "Not quite",
  },
};

function Choice({
  name,
  checked,
  disabled,
  onSelect,
  mark,
  children,
}: {
  name: string;
  checked: boolean;
  disabled: boolean;
  onSelect: () => void;
  mark: Mark;
  children: ReactNode;
}) {
  const m = mark ? MARKS[mark] : null;
  return (
    <label
      className={cn(
        "flex min-h-11 items-start gap-3 rounded-lg border px-3 py-2.5 text-[0.9375rem] text-site-text leading-snug transition-colors motion-reduce:transition-none",
        "has-focus-visible:outline-2 has-focus-visible:outline-site-accent has-focus-visible:outline-offset-2",
        mark === "right" || mark === "answer"
          ? "border-site-success/70"
          : mark === "missed"
            ? "border-site-border-hover border-dashed"
            : checked
              ? "border-site-accent bg-site-accent-subtle"
              : "border-site-border dark:border-white/10",
        disabled
          ? "cursor-default"
          : "cursor-pointer hover:border-site-border-hover",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="mt-0.5 size-4 shrink-0 accent-site-accent disabled:opacity-100"
      />
      <span className="min-w-0 flex-1 text-pretty [&_code]:text-[0.85em]">
        {children}
      </span>
      {m && (
        <span className="inline-flex shrink-0 items-center gap-1 text-site-text-secondary text-xs">
          {m.icon}
          {m.text}
        </span>
      )}
    </label>
  );
}
