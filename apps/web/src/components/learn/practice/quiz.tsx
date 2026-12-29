"use client";

import { CheckIcon, Cross2Icon } from "@radix-ui/react-icons";
import { type ReactNode, useId, useRef, useState } from "react";
import { saveItem } from "@/components/resources/learning-db";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import { frameProse, PracticeFrame, reveal, Verdict } from "./frame";
import { inlineCode } from "./inline-code";
import {
  checkAnswer,
  encodeRound,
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
  const { items, report } = useCourseProgress();
  const stored = items[id];
  // null: follow what's stored (it loads after the first render).
  const [local, setLocal] = useState<QuizRound | null>(null);
  const round = local ?? roundFromStored(stored, answer, choices.length);
  // Said when Check is pressed without a new choice.
  const [nudge, setNudge] = useState<string | null>(null);
  const firstTry = useRef(true);
  const why = useRef<HTMLDivElement>(null);
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const inWarmup = useInWarmup();
  const legendId = useId();

  const { phase, picked, missed } = round;
  const done = phase === "done";
  const right = done && picked === answer;

  const save = (next: QuizRound, extra: { attempt?: boolean } = {}) => {
    const shown = next.phase === "done" && next.picked !== answer;
    saveItem({
      course,
      item: id,
      kind: "quiz",
      state:
        next.phase === "open"
          ? "seen"
          : next.picked === answer
            ? "correct"
            : "wrong",
      answer: encodeRound(next),
      ...extra,
      ...(shown && { revealed: true }),
    }).catch(report);
  };

  const finish = (next: QuizRound) => {
    setLocal(next);
    // The Check button goes away; the explanation is what to read next.
    requestAnimationFrame(() => why.current?.focus());
  };

  const check = () => {
    if (picked === null || missed.includes(picked)) {
      setNudge(
        picked === null
          ? "Choose an answer first."
          : "Choose a different answer.",
      );
      return;
    }
    setNudge(null);
    const next = checkAnswer(round, answer, choices.length);
    const correct = next.picked === answer;
    save(next, { attempt: true });
    if (firstTry.current && !stored?.attempts) {
      capture("course_answer", { course, item: id, kind: "quiz", correct });
    }
    firstTry.current = false;
    if (next.phase === "done") finish(next);
    else setLocal(next);
  };

  const showAnswer = () => {
    const next: QuizRound = {
      phase: "done",
      picked: missed.at(-1) ?? null,
      missed,
    };
    setNudge(null);
    save(next);
    finish(next);
  };

  const again = () => {
    setLocal(freshRound);
    save(freshRound);
    // The button that had focus is gone; start again at the choices.
    requestAnimationFrame(() =>
      fieldset.current?.querySelector<HTMLInputElement>("input")?.focus(),
    );
  };

  const verdict =
    nudge ??
    (phase === "retry" ? (
      "Not quite. Try once more, or show the answer."
    ) : !done ? null : right ? (
      // The chosen answer already shows "Right"; this is for screen readers.
      <span className="sr-only">Right.</span>
    ) : (
      <>
        Not quite. The answer is:{" "}
        <span className="font-medium">{inlineCode(choices[answer])}</span>
      </>
    ));

  const explanation = (
    <>
      <p className="mb-2 text-sm font-medium text-site-text">Why</p>
      <div className={frameProse}>{children}</div>
    </>
  );

  const body = (
    <div
      className={cn(inWarmup ? "px-4 py-5 sm:px-5" : "px-4 pt-4 pb-5 sm:px-5")}
    >
      <fieldset ref={fieldset} className="m-0 min-w-0 border-0 p-0">
        <legend
          id={legendId}
          className="float-left mb-4 w-full leading-snug font-medium text-pretty text-site-text [&_code]:text-[0.85em]"
        >
          {inlineCode(question)}
        </legend>
        <div className="clear-both space-y-2">
          {choices.map((choice, i) => (
            <Choice
              // eslint-disable-next-line react/no-array-index-key -- choices are fixed authored strings
              key={i}
              name={id}
              checked={picked === i}
              done={done}
              onSelect={() => {
                setNudge(null);
                setLocal({ ...round, picked: i });
              }}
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
        live={local !== null || nudge !== null}
        className="mt-3 text-sm text-pretty text-site-text"
      >
        {verdict}
      </Verdict>

      {!done && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button type="button" onClick={check} variant="accent" size="touch">
            Check answer
          </Button>
          {phase === "retry" && (
            <Button
              type="button"
              onClick={showAnswer}
              variant="underline"
              size="inline"
            >
              Show the answer
            </Button>
          )}
        </div>
      )}

      {!done && (
        // Without JavaScript the buttons do nothing; the answer is still here.
        <noscript>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-site-text-secondary">
              Show the answer
            </summary>
            <p className="mt-2 mb-4 text-site-text">
              {inlineCode(choices[answer])}
            </p>
            {explanation}
          </details>
        </noscript>
      )}

      {done && (
        <>
          <div
            ref={why}
            tabIndex={-1}
            className={cn(
              "mt-5 border-t border-site-border pt-4 outline-none dark:border-white/8",
              reveal,
            )}
          >
            {explanation}
          </div>
          <Button
            type="button"
            onClick={again}
            variant="underline"
            size="inline"
            className="mt-2"
          >
            Answer again
          </Button>
        </>
      )}
    </div>
  );

  if (inWarmup) {
    return (
      <div className="border-t border-site-border first:border-t-0 dark:border-white/8">
        {body}
      </div>
    );
  }
  return (
    <PracticeFrame
      label="Question"
      title={inlineCode(question)}
      labelledBy={legendId}
    >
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

/**
 * One option. Once answered the radio becomes a static dot: disabled radios
 * render too faint to see which one was picked, and the marks say it in words.
 */
function Choice({
  name,
  checked,
  done,
  onSelect,
  mark,
  children,
}: {
  name: string;
  checked: boolean;
  done: boolean;
  onSelect: () => void;
  mark: Mark;
  children: ReactNode;
}) {
  const m = mark ? MARKS[mark] : null;
  const Row = done ? "div" : "label";
  return (
    <Row
      className={cn(
        "flex min-h-11 items-start gap-3 rounded-lg border px-3 py-2.5 text-[0.9375rem] leading-snug text-site-text transition-colors motion-reduce:transition-none",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-site-accent",
        mark === "right" || mark === "answer"
          ? "border-site-success/70"
          : mark === "missed"
            ? "border-dashed border-site-border-hover"
            : checked
              ? "border-site-accent bg-site-accent-subtle"
              : "border-site-border dark:border-white/10",
        !done && "cursor-pointer hover:border-site-border-hover",
      )}
    >
      {done ? (
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
            checked ? "border-site-accent" : "border-site-border-hover",
          )}
        >
          {checked && <span className="size-2 rounded-full bg-site-accent" />}
        </span>
      ) : (
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onSelect}
          // The row draws the focus ring, so the radio skips the browser's.
          className="mt-0.5 size-4 shrink-0 accent-site-accent focus-visible:outline-none"
        />
      )}
      <span className="min-w-0 flex-1 text-pretty [&_code]:text-[0.85em]">
        {children}
      </span>
      {m && (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-site-text-secondary">
          {m.icon}
          {m.text}
        </span>
      )}
    </Row>
  );
}
