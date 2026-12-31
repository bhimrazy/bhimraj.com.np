"use client";

import { ChevronDownIcon, CopyIcon } from "@radix-ui/react-icons";
import { type ReactNode, type Ref, useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { kicker } from "./chrome";
import { type CodeDiff, describeDiff, markedLines } from "./code-diff";
import { CodeEditor } from "./editor/code-editor";
import { hangingIndent } from "./editor/hanging-indent";

export type HintContent = { title: string; content: ReactNode };

/** Menus in lesson blocks: site tokens instead of the shadcn greys. */
export const menuContent =
  "min-w-56 rounded-lg border-site-border bg-site-card p-1 text-site-text shadow-lg dark:border-white/10 dark:bg-site-card dark:text-site-text";
export const menuItem =
  "min-h-11 cursor-pointer rounded-md px-3 text-sm focus:bg-site-bg-secondary data-[disabled]:cursor-default data-[disabled]:text-site-text-tertiary data-[disabled]:opacity-100 md:pointer-fine:min-h-9 dark:focus:bg-site-bg-secondary";

/**
 * Three named rungs, opened one at a time and never locked. Opened hints
 * stay open (stored with the exercise). The parent focuses the newest `<li>`
 * through `listRef`, since the button can disappear after the last hint.
 */
export function HintLadder({
  hints,
  open,
  onOpenNext,
  listRef,
}: {
  hints: HintContent[];
  open: number;
  onOpenNext: () => void;
  listRef?: Ref<HTMLOListElement>;
}) {
  const id = useId();
  const next = hints[open];
  return (
    <div className="space-y-3">
      {open > 0 && (
        <ol id={id} ref={listRef} className="space-y-3">
          {hints.slice(0, open).map((hint, i) => (
            <li
              key={hint.title}
              tabIndex={-1}
              className="rounded-lg border border-site-border px-4 py-3 outline-none dark:border-white/8"
            >
              <p className="text-sm font-medium text-site-text">
                <span className="mr-2 font-mono text-xs text-site-text-tertiary">
                  {i + 1}
                </span>
                {hint.title}
              </p>
              <div className="lesson-hint mt-1.5 text-sm leading-relaxed text-pretty text-site-text-secondary">
                {hint.content}
              </div>
            </li>
          ))}
        </ol>
      )}
      {next && (
        <Button
          type="button"
          variant="outline-strong"
          size="touch-sm"
          // Each press opens the next hint, so this one is always collapsed.
          aria-expanded={false}
          aria-controls={open > 0 ? id : undefined}
          onClick={onOpenNext}
        >
          Hint {open + 1} of {hints.length}: {next.title.toLowerCase()}
        </Button>
      )}
    </div>
  );
}

/** Before three failed checks, a nudge toward the next hint first. */
export function SolutionConfirm({
  id,
  checks,
  nextHint,
  onHint,
  onShow,
  onCancel,
}: {
  id: string;
  /** Failed checks so far; null where nothing is checked in the page (`<Files solution>`). */
  checks: number | null;
  nextHint: { n: number; title: string } | null;
  onHint: () => void;
  onShow: () => void;
  onCancel: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  // It opens because the learner asked for it: take focus to its first choice.
  useEffect(() => {
    box.current?.querySelector("button")?.focus();
  }, []);
  return (
    <section
      ref={box}
      id={id}
      aria-label="Show the solution?"
      className="space-y-3 rounded-lg border border-site-border px-4 py-3 dark:border-white/8"
    >
      <p className="text-sm text-pretty text-site-text">
        {checks === null
          ? ""
          : checks === 0
            ? "You haven't checked your code yet. "
            : `You have checked ${checks === 1 ? "once" : `${checks} times`}. `}
        {nextHint
          ? `Hint ${nextHint.n} (${nextHint.title.toLowerCase()}) might be enough.`
          : "Reading the solution is fine; then try writing it yourself."}
      </p>
      <div className="flex flex-wrap gap-2">
        {nextHint && (
          <Button
            type="button"
            variant="outline-strong"
            size="touch-sm"
            onClick={onHint}
          >
            Show hint {nextHint.n}
          </Button>
        )}
        <Button
          type="button"
          variant="outline-strong"
          size="touch-sm"
          onClick={onShow}
        >
          Show the solution
        </Button>
        <Button
          type="button"
          variant="underline"
          size="inline"
          onClick={onCancel}
        >
          Not now
        </Button>
      </div>
    </section>
  );
}

/** The solution, read-only, below the learner's code; never overwrites it. */
export function SolutionPanel({
  id,
  code,
  diff,
  onUse,
  onCopy,
}: {
  id: string;
  code: string;
  /** How the learner's code differs from it. */
  diff: CodeDiff;
  onUse: () => void;
  onCopy: () => void;
}) {
  const title = useRef<HTMLParagraphElement>(null);
  // Mounted only when the learner asks for it, so focus follows.
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    // A flush section of the exercise card, like Output: no box in a box.
    <div id={id} className="border-t border-site-border dark:border-white/8">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-5">
        <p
          ref={title}
          tabIndex={-1}
          className={cn(kicker, "text-site-text-tertiary outline-none")}
        >
          Solution
        </p>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="underline"
            size="inline"
            onClick={onUse}
          >
            Use this code
          </Button>
          <Button
            type="button"
            variant="underline"
            size="inline"
            className="ml-3"
            onClick={onCopy}
          >
            <CopyIcon aria-hidden className="size-3.5" />
            Copy
          </Button>
        </div>
      </div>
      <p className="px-4 pb-1 text-sm text-pretty text-site-text-secondary sm:px-5">
        {describeDiff(diff)}
      </p>
      <ReadOnlyCode
        code={code}
        label="Solution code"
        marked={markedLines(diff)}
      />
    </div>
  );
}

function ReadOnlyCode({
  code,
  label,
  marked,
}: {
  code: string;
  label: string;
  marked?: number[];
}) {
  const lines = code.replace(/\n$/, "").split("\n");
  return (
    <CodeEditor
      readOnly
      load
      label={label}
      marked={marked}
      initialCode={() => code}
      staticCode={hangingIndent(
        <code>
          {lines.map((line, i) => (
            <span
              // eslint-disable-next-line react/no-array-index-key -- lines are positional.
              key={i}
            >
              <span className="line" data-line={i + 1}>
                {line}
              </span>
              {i < lines.length - 1 ? "\n" : ""}
            </span>
          ))}
        </code>,
      )}
    />
  );
}

/** "View the tests": what Check runs, read-only. */
export function TestsPanel({ id, tests }: { id: string; tests: string }) {
  return (
    <div
      id={id}
      className="overflow-hidden rounded-lg border border-site-border dark:border-white/8"
    >
      <p className="border-b border-site-border px-4 py-2.5 text-sm text-pretty text-site-text-secondary dark:border-white/8">
        Check adds these tests after your code and runs them.
      </p>
      <ReadOnlyCode code={tests} label="The tests Check runs" />
    </div>
  );
}

export type StuckAction = {
  label: string;
  onSelect: () => void;
  /**
   * The action focuses something itself. It runs once the menu has closed:
   * an open menu traps focus, and closing it would refocus "Stuck?".
   */
  movesFocus?: boolean;
};

/** "Stuck?": every way forward in one place. */
export function StuckMenu({ actions }: { actions: StuckAction[] }) {
  const afterClose = useRef<(() => void) | null>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="muted" size="inline" />}>
        Stuck?
        <ChevronDownIcon aria-hidden className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className={menuContent}
        finalFocus={() => {
          const run = afterClose.current;
          if (!run) return true;
          afterClose.current = null;
          run();
          return false;
        }}
      >
        {actions.map((a) => (
          <DropdownMenuItem
            key={a.label}
            className={menuItem}
            onClick={() => {
              if (a.movesFocus) afterClose.current = a.onSelect;
              else a.onSelect();
            }}
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
