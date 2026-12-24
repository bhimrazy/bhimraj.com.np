"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  problemMessage,
  saveItem,
  type StorageProblem,
  storageProblem,
} from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCourseProgress, useLesson } from "../lesson-provider";
import {
  decodeExplain,
  encodeExplain,
  type ExplainAnswer,
} from "./explain-answer";
import { frameProse, PracticeFrame, reveal } from "./frame";
import { inlineCode } from "./inline-code";

/** About a sentence; enough that comparing means something. */
const MIN_CHARS = 20;
const SAVE_DELAY_MS = 800;
const NOT_SAVED = "Not saved: this browser blocks storage.";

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
  const { items, status: storage, report } = useCourseProgress();
  const stored = items[id];
  // null: follow what's stored (it loads after the first render).
  const [draft, setDraft] = useState<ExplainAnswer | null>(null);
  const value = draft ?? decodeExplain(stored?.answer);
  const [opened, setOpened] = useState(false);
  const shown = opened || stored?.revealed === true;
  const [saved, setSaved] = useState<"idle" | "saved" | StorageProblem>("idle");
  // "Saved" is said once per visit to the field, not after every pause.
  const [spoken, setSpoken] = useState("");
  const announced = useRef(false);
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
      .then(() => {
        // A skip with an empty box keeps nothing of theirs: no "Saved".
        if (!next.text.trim() && next.checked.length === 0) return;
        setSaved("saved");
        if (!announced.current) {
          announced.current = true;
          setSpoken("Saved");
        }
      })
      .catch((error: unknown) => {
        report(error);
        const problem = storageProblem(error);
        setSaved(problem);
        setSpoken(problemMessage(problem, NOT_SAVED));
      });
  };

  // Typing then leaving inside the save delay still saves: on blur, on
  // unmount (client-side navigation), and when the page is hidden or closed.
  // An IndexedDB write started while the page unloads can be dropped, so
  // that last case also parks the text in localStorage, synchronously, and
  // the next visit saves it properly.
  const parked = `learn-explain:${course}:${id}`;
  const flush = useRef((_unloading?: boolean) => {});
  flush.current = (unloading) => {
    const next = pending.current;
    if (!next) return;
    if (unloading) {
      try {
        localStorage.setItem(parked, encodeExplain(next));
      } catch {
        // No storage at all; nothing more to try.
      }
    }
    persist(next);
  };
  const resume = useRef((_text: string) => {});
  resume.current = (text) => {
    const next = decodeExplain(text);
    setDraft(next);
    announced.current = true; // Nothing to announce on page load.
    persist(next);
  };
  useEffect(() => {
    try {
      const text = localStorage.getItem(parked);
      if (text !== null) {
        localStorage.removeItem(parked);
        resume.current(text);
      }
    } catch {
      // localStorage blocked: nothing was parked.
    }
    const onHide = () => flush.current(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush.current(true);
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      flush.current();
    };
  }, [parked]);

  const type = (text: string) => {
    const next = { ...value, text };
    setDraft(next);
    if (saved === "saved") setSaved("idle");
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

  // A problem the page already knows about (another tab, no storage) shows
  // before the first save fails.
  const problem: StorageProblem | null =
    saved !== "idle" && saved !== "saved"
      ? saved
      : storage === "loading" || storage === "ready"
        ? null
        : storage;
  const note = problem
    ? problemMessage(problem, NOT_SAVED)
    : saved === "saved"
      ? "Saved"
      : null;

  const ready = value.text.trim().length >= MIN_CHARS;

  return (
    <PracticeFrame
      label="Explain"
      note="in your own words"
      title={inlineCode(prompt)}
    >
      <div className="px-4 pt-4 pb-5 sm:px-5">
        <label
          htmlFor={fieldId}
          className="block leading-snug font-medium text-pretty text-site-text [&_code]:text-[0.85em]"
        >
          {inlineCode(prompt)}
        </label>
        <textarea
          id={fieldId}
          value={value.text}
          onChange={(e) => type(e.target.value)}
          onFocus={() => {
            announced.current = false;
            setSpoken("");
          }}
          onBlur={() => flush.current()}
          rows={3}
          aria-describedby={noteId}
          className={cn(
            "mt-3 block [field-sizing:content] min-h-24 w-full resize-y rounded-lg border border-site-border bg-site-bg px-3 py-2.5 text-base leading-relaxed text-site-text placeholder:text-site-text-tertiary dark:border-white/10 dark:bg-site-bg-secondary/40",
            focusRing,
          )}
        />
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-site-text-tertiary">
          <p id={noteId}>Stays in this browser. Never sent anywhere.</p>
          <p>{note}</p>
          <p aria-live="polite" className="sr-only">
            {spoken}
          </p>
        </div>
        {!shown && !ready && value.text.trim().length > 0 && (
          <p className="mt-2 text-xs text-site-text-tertiary">
            Write a sentence first, or skip.
          </p>
        )}

        {!shown && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Button
              type="button"
              onClick={show}
              disabled={!ready}
              variant="outline-strong"
              size="touch"
            >
              Compare with one good answer
            </Button>
            <Button
              type="button"
              onClick={show}
              variant="underline"
              size="inline"
            >
              Skip and show it
            </Button>
          </div>
        )}

        {!shown && (
          // Without JavaScript the buttons do nothing; the answer is still here.
          <noscript>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-site-text-secondary">
                Show one good answer
              </summary>
              <div className={cn(frameProse, "mt-2")}>{children}</div>
            </details>
          </noscript>
        )}

        {shown && (
          <div
            ref={model}
            tabIndex={-1}
            className={cn(
              "mt-5 space-y-5 border-t border-site-border pt-4 outline-none dark:border-white/8",
              reveal,
            )}
          >
            <div>
              <p className="mb-2 text-sm font-medium text-site-text">
                One good answer
              </p>
              <div className={frameProse}>{children}</div>
            </div>
            {points.length > 0 && (
              <fieldset className="m-0 min-w-0 border-0 p-0">
                <legend className="float-left mb-1 w-full text-sm font-medium text-site-text">
                  Did yours mention…
                </legend>
                <ul className="clear-both">
                  {points.map((point, i) => (
                    // eslint-disable-next-line react/no-array-index-key -- points are fixed authored strings
                    <li key={i}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-[0.9375rem] leading-snug text-site-text [&_code]:text-[0.85em]">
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
