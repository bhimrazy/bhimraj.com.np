import {
  CheckCircledIcon,
  CircleIcon,
  CrossCircledIcon,
} from "@radix-ui/react-icons";
import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PracticeFrame } from "../practice/frame";
import type { Phase } from "./use-run";

/** The card a lab sits in. `round` is "Round 1 of 3" where there are rounds. */
export function Lab({
  title,
  round,
  task,
  focusTask = false,
  children,
}: {
  title: string;
  round?: string;
  task: ReactNode;
  /** After "Next round": the button pressed is gone, so focus starts here. */
  focusTask?: boolean;
  children: ReactNode;
}) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focusTask) line.current?.focus();
  }, [focusTask]);
  return (
    <PracticeFrame label="Lab" title={title} note={round}>
      <div className="space-y-5 px-4 pt-4 pb-5 sm:px-5">
        <p
          ref={line}
          tabIndex={-1}
          className="scroll-mt-24 leading-snug font-medium text-pretty text-site-text outline-none"
        >
          {task}
        </p>
        {children}
      </div>
    </PracticeFrame>
  );
}

export type Goal = {
  text: string;
  /** What happened, shown beside the promise once the run is over. */
  got?: string;
  ok?: boolean;
};

/** The promises the learner's settings have to keep. */
export function Goals({ goals }: { goals: Goal[] }) {
  return (
    <ul className="divide-y divide-site-border border-y border-site-border text-sm dark:divide-white/8 dark:border-white/8">
      {goals.map(({ text, got, ok }) => {
        const Icon =
          ok === undefined
            ? CircleIcon
            : ok
              ? CheckCircledIcon
              : CrossCircledIcon;
        return (
          <li key={text} className="flex items-start gap-2.5 py-2.5">
            <Icon
              aria-hidden
              className={cn(
                "mt-0.5 size-4 shrink-0",
                ok === undefined
                  ? "text-site-text-tertiary"
                  : ok
                    ? "text-site-success"
                    : "text-site-danger",
              )}
            />
            <span className="min-w-0 flex-1 text-pretty text-site-text">
              {text}
            </span>
            {got && ok !== undefined && (
              <span className="shrink-0 font-mono text-xs leading-5 text-site-text-secondary tabular-nums">
                <span className="sr-only">{ok ? "Kept: " : "Broken: "}</span>
                {got}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The one main button, which turns into "Skip the wait" while a run plays. */
export function Actions({
  phase,
  go,
  onGo,
  onSkip,
  status,
}: {
  phase: Phase;
  go: string;
  onGo: () => void;
  onSkip: () => void;
  /** Beside the button: how long someone has been waiting. */
  status?: string | null;
}) {
  const playing = phase === "playing";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="button"
        variant={playing ? "outline-strong" : "accent"}
        size="touch"
        onClick={playing ? onSkip : onGo}
      >
        {playing ? "Skip the wait" : go}
      </Button>
      {status && (
        <span className="font-mono text-xs text-site-text-secondary tabular-nums">
          {status}
        </span>
      )}
    </div>
  );
}

/** What happened and why, then the way on. Always in the page, so screen readers hear it fill in. */
export function Outcome({
  next,
  onNext,
  children,
}: {
  /** The next step's button, once there is one. */
  next?: string | false;
  onNext?: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <div
        aria-live="polite"
        className="text-[0.9375rem] leading-relaxed text-pretty text-site-text-secondary [&_strong]:font-semibold [&_strong]:text-site-text"
      >
        {children}
      </div>
      {next && (
        <Button
          type="button"
          variant="outline-strong"
          size="touch"
          className="mt-4"
          onClick={onNext}
        >
          {next}
        </Button>
      )}
    </div>
  );
}
