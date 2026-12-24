import {
  ArrowDownIcon,
  CheckCircledIcon,
  CircleIcon,
  CrossCircledIcon,
} from "@radix-ui/react-icons";
import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";
import { usePrefersReducedMotion } from "@/components/mdx/hooks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PracticeFrame } from "../practice/frame";
import type { Phase } from "./use-run";

/** The card a lab sits in. `round` is "Round 1 of 3" where there are rounds. */
export function Lab({
  title,
  round,
  task,
  note,
  focusTask = false,
  phase,
  children,
}: {
  title: string;
  round?: string;
  task: ReactNode;
  /** A word the task needs, explained under it. */
  note?: ReactNode;
  /** After "Next round": the button pressed is gone, so focus starts here. */
  focusTask?: boolean;
  phase: Phase;
  children: ReactNode;
}) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!focusTask) return;
    line.current?.focus({ preventScroll: true });
    // The top of the card, so the task and what it asks for are both in view.
    line.current?.closest("[data-practice]")?.scrollIntoView();
  }, [focusTask]);
  // On a phone the button, what it starts and the result don't fit together.
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    if (phase === "ready") return;
    const card = line.current?.closest("[data-practice]");
    const watched = card?.querySelector("[data-watch]");
    // The result comes back with the controls, for the next try.
    // Whoever scrolled away during the run stays there.
    if (phase === "done" && !reduced && !onScreen(watched)) return;
    const part =
      phase === "playing" ? watched : card?.querySelector("[data-outcome]");
    part?.scrollIntoView({
      block: "nearest",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [phase, reduced]);
  return (
    <PracticeFrame
      label="Lab"
      title={title}
      note={round}
      // Below xl the outline bar sits under the site header.
      className="scroll-mt-12 xl:scroll-mt-4"
    >
      <div
        data-lab
        className="space-y-5 px-4 pt-4 pb-5 sm:px-5 [&_:is([data-watch],[data-outcome])]:scroll-mt-14 [&_:is([data-watch],[data-outcome])]:scroll-mb-4 xl:[&_:is([data-watch],[data-outcome])]:scroll-mt-4"
      >
        <div>
          <p
            ref={line}
            tabIndex={-1}
            className="leading-snug font-medium text-pretty text-site-text outline-none"
          >
            {task}
          </p>
          {note && (
            <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary">
              {note}
            </p>
          )}
        </div>
        {children}
      </div>
    </PracticeFrame>
  );
}

function onScreen(el?: Element | null) {
  if (!el) return false;
  const { top, bottom } = el.getBoundingClientRect();
  return top < window.innerHeight && bottom > 0;
}

export type Goal = {
  text: string;
  /** What happened, shown beside the promise once the run is over. */
  got?: string;
  ok?: boolean;
};

/** The promises the learner's settings have to keep. */
export function Goals({ goals }: { goals: Goal[] }) {
  const caption = useId();
  return (
    <div>
      <p id={caption} className="mb-2 text-sm text-site-text-secondary">
        Your goal: keep {goals.length === 1 ? "this promise" : "both promises"}
      </p>
      <ul
        aria-labelledby={caption}
        className="divide-y divide-site-border border-y border-site-border text-sm dark:divide-white/8 dark:border-white/8"
      >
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
    </div>
  );
}

/** A press this soon after the button changed was meant for the old one. */
const SETTLE_MS = 400;
/** Longer when a run ends by itself, just as someone reaches for "Skip the wait". */
const ENDED_MS = 1000;

/** The one main button, which turns into "Skip the wait" while a run plays. */
export function Actions({
  phase,
  go,
  onGo,
  onSkip,
  quiet = false,
  status,
  children,
}: {
  phase: Phase;
  go: ReactNode;
  onGo: (e: MouseEvent<HTMLElement>) => void;
  onSkip: () => void;
  /** The lab is solved, so the way on is the button that stands out. */
  quiet?: boolean;
  /** Beside the button: how long someone has been waiting. */
  status?: string | null;
  children?: ReactNode;
}) {
  const playing = phase === "playing";
  const changed = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    // Also for a new round, whose "Send" lands where "Next round" was.
    changed.current = performance.now();
  }, []);
  useEffect(() => {
    if (phase !== "ready") changed.current = performance.now();
  }, [phase]);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="button"
        variant={playing || quiet ? "outline-strong" : "accent"}
        size="touch"
        onClick={(e) => {
          const settle = phase === "done" ? ENDED_MS : SETTLE_MS;
          if (performance.now() - changed.current < settle) return;
          if (playing) onSkip();
          else onGo(e);
        }}
      >
        {playing ? "Skip the wait" : go}
      </Button>
      {children}
      {status && (
        <span className="font-mono text-xs text-site-text-secondary tabular-nums">
          {status}
        </span>
      )}
    </div>
  );
}

export const READ_ON = (
  <>
    Read on <ArrowDownIcon aria-hidden />
  </>
);

/** From a finished lab to the text, which starts right after it. */
export function readOn(e: MouseEvent<HTMLElement>) {
  const text = e.currentTarget.closest("[data-practice]")?.nextElementSibling;
  if (!(text instanceof HTMLElement)) return;
  text.tabIndex = -1;
  text.focus({ preventScroll: true });
  text.scrollIntoView();
}

/** What happened and why, then the way on. Always in the page, so screen readers hear it fill in. */
export function Outcome({
  next,
  onNext,
  finished = false,
  children,
}: {
  /** The next step's button, once there is one. */
  next?: string | false;
  onNext?: () => void;
  /** Nothing left to solve: the way on is the text below. */
  finished?: boolean;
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
      {(next || finished) && (
        <div className="mt-4 flex flex-wrap gap-3">
          {finished && (
            <Button
              type="button"
              variant="accent"
              size="touch"
              onClick={readOn}
            >
              {READ_ON}
            </Button>
          )}
          {next && (
            <Button
              type="button"
              variant={finished ? "outline-strong" : "accent"}
              size="touch"
              onClick={onNext}
            >
              {next}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
