"use client";

import { type KeyboardEvent, useState } from "react";
import { ControlBar } from "@/components/mdx/controls";
import { Narration } from "@/components/mdx/figure";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  mergeNarration,
  type MergeStep,
  mergeTies,
  type TableRow,
  tableText,
} from "./model";

/** Which tokens of a word the merge joins: left to right, no overlaps, as `merge` does. */
function joined(row: TableRow, step: MergeStep): boolean[] {
  const [a, b] = step.merge;
  const marks = row.tokens.map(() => false);
  for (let i = 0; i + 1 < row.tokens.length; i++) {
    if (row.tokens[i].id === a && row.tokens[i + 1].id === b) {
      marks[i] = marks[i + 1] = true;
      i++;
    }
  }
  return marks;
}

function Words({
  label,
  rows,
  marked,
}: {
  label: string;
  rows: TableRow[];
  marked: (row: TableRow) => boolean[];
}) {
  return (
    <div>
      <p className="mb-2 text-2xs text-site-text-tertiary">{label}</p>
      <p className="sr-only">{tableText(rows)}</p>
      <ul aria-hidden className="flex flex-wrap gap-x-3.5 gap-y-2">
        {rows.map((row) => {
          const marks = marked(row);
          return (
            <li
              key={row.tokens.map((t) => t.id).join()}
              className="flex items-center gap-1"
            >
              <span className="flex">
                {row.tokens.map((t, i) => (
                  <span
                    // eslint-disable-next-line react/no-array-index-key -- a word can repeat a token
                    key={i}
                    className={cn(
                      "-ml-px border px-1.5 py-0.5 first:ml-0 first:rounded-l last:rounded-r",
                      marks[i]
                        ? "relative border-site-accent bg-site-accent-subtle"
                        : "border-site-border",
                    )}
                  >
                    {t.text}
                  </span>
                ))}
              </span>
              <span className="text-site-text-tertiary">×{row.n}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Step({ step }: { step: MergeStep }) {
  const ties = new Set(mergeTies(step));
  const [a, b] = step.merge;
  return (
    <div className="space-y-4">
      <Words
        label="table: each word as tokens, and its count"
        rows={step.table}
        marked={(row) => joined(row, step)}
      />
      <div>
        <p className="mb-2 text-2xs text-site-text-tertiary">
          pair counts, in table order
        </p>
        <ol className="flex flex-wrap gap-1.5">
          {step.pairs.map((p, i) => (
            <li
              key={`${p.left.id},${p.right.id}`}
              className={cn(
                "rounded-md border px-2 py-0.5 whitespace-nowrap",
                i === step.best
                  ? "border-site-accent bg-site-accent-subtle"
                  : ties.has(p)
                    ? "border-dashed border-site-accent"
                    : "border-site-border",
              )}
            >
              {p.left.text} {p.right.text}{" "}
              <span
                className={cn(
                  "tabular-nums",
                  i === step.best
                    ? "text-site-accent-text"
                    : "text-site-text-tertiary",
                )}
              >
                {p.n}
              </span>
              {i === step.best && <span className="sr-only"> (wins)</span>}
            </li>
          ))}
        </ol>
      </div>
      <p className="overflow-x-auto whitespace-nowrap">
        <span className="text-site-text-tertiary">prints </span>({a}, {b}) -&gt;{" "}
        <span className="text-site-accent-text">
          {step.token.id} &quot;{step.token.text}&quot;
        </span>
      </p>
      <Words
        label="table after the merge"
        rows={step.after}
        marked={(row) => row.tokens.map((t) => t.id === step.token.id)}
      />
    </div>
  );
}

/** Lesson 3.5's trainer, one merge at a time. Arrow keys step too. */
export function MergeStepperView({ steps }: { steps: MergeStep[] }) {
  const [at, setAt] = useState(0);
  const go = (i: number) => setAt(Math.max(0, Math.min(steps.length - 1, i)));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- arrow-key shortcuts for the buttons inside
    <div onKeyDown={onKeyDown}>
      {/* Every merge shares one grid cell, so the figure is as tall as the
          tallest merge and the buttons below never move. */}
      <div className="grid font-mono text-xs text-site-text [font-variant-ligatures:none]">
        {steps.map((s, i) => (
          <div
            key={s.k}
            aria-hidden={i !== at}
            className={cn(
              "col-start-1 row-start-1 min-w-0",
              i !== at && "invisible",
            )}
          >
            <Step step={s} />
          </div>
        ))}
      </div>

      <Narration>{mergeNarration(steps[at])}</Narration>
      <ControlBar className="mt-3">
        {/* aria-disabled rather than disabled, so focus never drops to <body>. */}
        <Button
          variant="figure"
          size="sm"
          className="pointer-coarse:h-10"
          onClick={() => go(at - 1)}
          aria-disabled={at === 0}
          aria-label="Previous merge"
        >
          ← Prev
        </Button>
        <Button
          variant="figure"
          size="sm"
          className="pointer-coarse:h-10"
          onClick={() => go(at + 1)}
          aria-disabled={at === steps.length - 1}
          aria-label="Next merge"
        >
          Next →
        </Button>
        <span aria-hidden className="tabular-nums">
          Merge {at + 1} of {steps.length}
        </span>
      </ControlBar>
    </div>
  );
}
