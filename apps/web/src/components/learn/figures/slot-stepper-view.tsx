"use client";

import { useId, useState } from "react";
import { ControlBar } from "@/components/mdx/controls";
import { Narration } from "@/components/mdx/figure";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type SlotStep, slotNarration } from "./model";

const fade = "transition-colors duration-200 motion-reduce:transition-none";

/** What each part of the line does: in general, or for this vote. */
function phases(step: SlotStep | null) {
  const key = step ? `"${step.vote}"` : "vote";
  return [
    {
      code: `counts.entry(${key})`,
      text: !step
        ? "finds the slot for the key"
        : step.isNew
          ? "no slot yet, so it makes an empty one"
          : `finds the slot; it holds ${step.before}`,
      skipped: false,
    },
    {
      code: ".or_insert(0)",
      text: !step
        ? "puts 0 in the slot, only if it is new"
        : step.isNew
          ? "the slot is new: puts 0 in it"
          : "skipped: the slot already has a number",
      skipped: step !== null && !step.isNew,
    },
    {
      code: "+= 1",
      text: !step
        ? "adds 1 to the number in the slot"
        : `adds 1: ${step.before} → ${step.after}`,
      skipped: false,
    },
  ];
}

/**
 * `at` is the vote on show; null is the finished map, which is also the
 * server frame. Next vote walks the list and ends back on the finished map.
 */
export function SlotStepperView({ steps }: { steps: SlotStep[] }) {
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const step = at === null ? null : steps[at];
  const map = (step ?? steps[steps.length - 1]).map;
  const next = () =>
    setAt((a) => (a === null ? 0 : a + 1 < steps.length ? a + 1 : null));

  return (
    <div className="[font-variant-ligatures:none]">
      <ol
        aria-label="Votes"
        className="flex flex-wrap gap-1.5 font-mono text-xs"
      >
        {steps.map((s) => {
          const state =
            at === null || s.index < at
              ? "done"
              : s.index === at
                ? "current"
                : "todo";
          return (
            <li
              key={s.index}
              aria-current={state === "current" ? "step" : undefined}
              className={cn(
                "rounded-md border px-2 py-1",
                fade,
                state === "current"
                  ? "border-site-accent bg-site-accent-subtle text-site-text"
                  : state === "done"
                    ? "border-site-border text-site-text"
                    : "border-dashed border-site-border text-site-text-tertiary",
              )}
            >
              {s.vote}
            </li>
          );
        })}
      </ol>

      <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-8">
        <div className="min-w-0">
          <p className="overflow-x-auto font-mono text-xs whitespace-nowrap text-site-text">
            *counts.entry({step ? `"${step.vote}"` : "vote"}).or_insert(0) += 1;
          </p>
          <ol className="mt-3 space-y-2 text-sm">
            {phases(step).map((p, i) => (
              <li key={p.code} className="flex gap-3">
                <span
                  aria-hidden
                  className="w-4 shrink-0 pt-px font-mono text-2xs text-site-text-tertiary"
                >
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "min-w-0",
                    fade,
                    p.skipped ? "text-site-text-tertiary" : "text-site-text",
                  )}
                >
                  <span
                    className={cn(
                      "font-mono text-xs",
                      p.skipped && "line-through decoration-site-text-tertiary",
                    )}
                  >
                    {p.code}
                  </span>{" "}
                  <span
                    className={
                      p.skipped
                        ? "text-site-text-tertiary"
                        : "text-site-text-secondary"
                    }
                  >
                    {p.text}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="self-start font-mono text-xs">
          <p id={`${id}-map`} className="mb-2 text-2xs text-site-text-tertiary">
            counts
          </p>
          <dl aria-labelledby={`${id}-map`}>
            {map.map(([key, n]) => {
              const active = step?.vote === key;
              return (
                <div
                  key={key}
                  className={cn(
                    "flex justify-between gap-3 border-b border-l-2 border-site-border py-1.5 pr-2 pl-2 first:border-t",
                    fade,
                    active
                      ? "border-l-site-accent bg-site-accent-subtle"
                      : "border-l-transparent",
                  )}
                >
                  <dt className="text-site-text">
                    {key}
                    {active && step.isNew && (
                      <span className="ml-2 text-site-accent-text">new</span>
                    )}
                  </dt>
                  <dd className="text-site-text tabular-nums">
                    {active && (
                      <span className="text-site-text-tertiary">
                        {step.before} →{" "}
                      </span>
                    )}
                    {n}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>

      <Narration>{slotNarration(steps, at)}</Narration>
      <ControlBar className="mt-3">
        <Button
          variant="figure"
          size="sm"
          className="pointer-coarse:h-10"
          onClick={next}
        >
          {at === null ? "Step through the votes" : "Next vote"}
        </Button>
        {at !== null && (
          <Button
            variant="figure"
            size="sm"
            className="pointer-coarse:h-10"
            onClick={() => setAt(null)}
            aria-label="Reset to the finished map"
          >
            Reset
          </Button>
        )}
        <span aria-hidden className="tabular-nums">
          {at === null
            ? `${steps.length} votes`
            : `vote ${at + 1} of ${steps.length}`}
        </span>
      </ControlBar>
    </div>
  );
}
