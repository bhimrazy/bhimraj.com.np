"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { saveItem } from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import {
  decodeExplain,
  type ExplainAnswer,
  encodeExplain,
} from "./explain-answer";
import {
  frameProse,
  kicker,
  PracticeFrame,
  reveal,
  secondaryButton,
  textButton,
} from "./frame";
import { inlineCode } from "./inline-code";

/** About a sentence; enough that comparing means something. */
const MIN_CHARS = 20;
const SAVE_DELAY_MS = 800;

/**
 * Self-explanation: the learner writes, then compares with one good answer
 * (`children`) and ticks the `points` theirs covered. Text and ticks stay
 * in IndexedDB; nothing here is sent anywhere, analytics included.
 */
export function Explain({
  id,
  prompt,
  points,
  children,
}: {
  id: string;
  prompt: string;
  /** What a good answer mentions; the learner's self-check list. */
  points: string[];
  /** One good answer. */
  children?: ReactNode;
}) {
  const { course } = useLesson();
  const { items } = useCourseProgress();
  const stored = items[id];
  // null: follow what's stored (it loads after the first render).
  const [draft, setDraft] = useState<ExplainAnswer | null>(null);
  const value = draft ?? decodeExplain(stored?.answer);
  const [opened, setOpened] = useState(false);
  const shown = opened || stored?.revealed === true;
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const timer = useRef<number>(undefined);
  const pending = useRef<ExplainAnswer | null>(null);
  const model = useRef<HTMLDivElement>(null);
  const fieldId = useId();
  const noteId = useId();

  const persist = (next: ExplainAnswer, revealed?: boolean) => {
    window.clearTimeout(timer.current);
    pending.current = null;
    saveItem({
      course,
      item: id,
      kind: "explain",
      state: next.text.trim() ? "answered" : "seen",
      answer: encodeExplain(next),
      ...(revealed && { revealed }),
    })
      .then(() => setStatus("saved"))
      .catch(() => setStatus("failed"));
  };

  // Leaving the page mid-pause still saves what was typed.
  const latest = useRef(persist);
  latest.current = persist;
  useEffect(
    () => () => {
      if (pending.current) latest.current(pending.current);
    },
    [],
  );

  const type = (text: string) => {
    const next = { ...value, text };
    setDraft(next);
    setStatus("idle");
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => persist(next), SAVE_DELAY_MS);
  };

  const tick = (i: number, on: boolean) => {
    const checked = on
      ? [...new Set([...value.checked, i])].sort((a, b) => a - b)
      : value.checked.filter((n) => n !== i);
    const next = { ...value, checked };
    setDraft(next);
    persist(next);
  };

  const show = () => {
    setOpened(true);
    setDraft(value);
    persist(value, true);
    requestAnimationFrame(() => model.current?.focus());
  };

  const ready = value.text.trim().length >= MIN_CHARS;

  return (
    <PracticeFrame label="Explain · in your own words">
      <div className="px-4 pt-4 pb-5 sm:px-6">
        <label
          htmlFor={fieldId}
          className="block text-pretty font-medium text-site-text leading-snug [&_code]:text-[0.85em]"
        >
          {inlineCode(prompt)}
        </label>
        <textarea
          id={fieldId}
          value={value.text}
          onChange={(e) => type(e.target.value)}
          rows={3}
          aria-describedby={noteId}
          className={cn(
            "mt-3 block min-h-24 w-full resize-y rounded-lg border border-site-border bg-site-bg px-3 py-2.5 text-base text-site-text leading-relaxed [field-sizing:content] placeholder:text-site-text-tertiary dark:border-white/10 dark:bg-site-bg-secondary/40",
            focusRing,
          )}
        />
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-site-text-tertiary text-xs">
          <p id={noteId}>Stays in this browser. Never sent anywhere.</p>
          <p aria-live="polite">
            {status === "saved"
              ? "Saved"
              : status === "failed"
                ? "Not saved: this browser blocks storage"
                : null}
          </p>
        </div>

        {!shown && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={show}
              disabled={!ready}
              className={secondaryButton}
            >
              Compare with my answer
            </button>
            <button type="button" onClick={show} className={textButton}>
              Skip and show it
            </button>
          </div>
        )}

        {shown && (
          <div
            ref={model}
            tabIndex={-1}
            className={cn(
              "mt-5 space-y-5 border-site-border border-t pt-4 outline-none dark:border-white/8",
              reveal,
            )}
          >
            <div>
              <p className={cn(kicker, "mb-2 text-site-text-tertiary")}>
                One good answer
              </p>
              <div className={frameProse}>{children}</div>
            </div>
            {points.length > 0 && (
              <fieldset className="m-0 min-w-0 border-0 p-0">
                <legend
                  className={cn(
                    kicker,
                    "float-left mb-1 w-full text-site-text-tertiary",
                  )}
                >
                  Did yours mention
                </legend>
                <ul className="clear-both">
                  {points.map((point, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: points are fixed authored strings
                    <li key={i}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-[0.9375rem] text-site-text leading-snug [&_code]:text-[0.85em]">
                        <input
                          type="checkbox"
                          checked={value.checked.includes(i)}
                          onChange={(e) => tick(i, e.target.checked)}
                          className={cn(
                            "mt-0.5 size-4 shrink-0 accent-site-accent",
                            focusRing,
                          )}
                        />
                        <span className="text-pretty">{inlineCode(point)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
          </div>
        )}
      </div>
    </PracticeFrame>
  );
}
