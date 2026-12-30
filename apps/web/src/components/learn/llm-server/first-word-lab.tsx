"use client";

import { Slider } from "@base-ui/react/slider";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  judge,
  type Round,
  ROUNDS,
  serve,
  SPAN,
} from "@/lib/llm-server/first-word";
import { count, seconds } from "@/lib/llm-server/format";
import { wordsBy } from "@/lib/llm-server/run";
import { cn } from "@/lib/utils";
import { Answer, Chat, Message } from "./chat";
import { Actions, Lab, Outcome, READ_ON, readOn } from "./lab";
import { LABS } from "./labs";
import { Axis, type Block } from "./ribbon";
import { useRun } from "./use-run";

/** Three guesses at one question: when does the first word arrive? */
export function FirstWordLab() {
  const [turn, setTurn] = useState(0);
  const at = turn % ROUNDS.length;
  return (
    <RoundLab
      key={turn}
      at={at}
      moved={turn > 0}
      round={ROUNDS[at]}
      onNext={() => setTurn(turn + 1)}
    />
  );
}

function RoundLab({
  at,
  moved,
  round,
  onNext,
}: {
  at: number;
  moved: boolean;
  round: Round;
  onNext: () => void;
}) {
  const [guess, setGuess] = useState(0);
  // Sending without a guess would skip the question.
  const [placed, setPlaced] = useState(false);
  const [asked, setAsked] = useState(false);
  const result = useMemo(() => serve(round), [round]);
  const you = result.people[0];
  const first = you.words[0];
  const { phase, now, start, skip } = useRun(result.end);
  const shown = phase === "ready" ? 0 : wordsBy(you, now);
  const { close, off } = judge(round, guess);
  const exact = seconds(guess) === seconds(first);
  const done = phase === "done";
  const last = at === ROUNDS.length - 1;

  return (
    <Lab
      title={LABS.FirstWordLab.title}
      round={`Round ${at + 1} of ${ROUNDS.length}`}
      focusTask={moved}
      phase={phase}
      task={
        <>
          {round.change} When will the first word appear? Drag the marker there
          <span className="pointer-coarse:hidden">
            {" "}
            (or use the arrow keys)
          </span>
          , then send.
        </>
      }
      note={
        at === 0 &&
        "Models count text in tokens: words, or pieces of words. This letter's 375 words make about 500 tokens."
      }
    >
      <div data-watch className="space-y-4">
        <Chat name="Your chat" tone="you">
          <Message file={`letter.txt, ${count(round.read)} tokens`}>
            What do I need to do for the trip?
          </Message>
          <Answer
            text={round.answer}
            shown={shown}
            className="max-sm:text-xs max-sm:leading-relaxed"
            live={
              phase === "playing" && shown === 0 && `waiting ${seconds(now)}`
            }
            after={`all ${you.words.length} words after ${seconds(result.end)}`}
          />
        </Chat>

        <TimeLine
          guess={guess}
          placed={placed}
          onGuess={setGuess}
          onPlace={() => setPlaced(true)}
          locked={phase !== "ready"}
          blocks={blocksOf(result.steps)}
          first={first}
          now={now}
        />
      </div>

      <div data-outcome className="space-y-4">
        <Outcome>
          {done && (
            <p>
              <strong>
                {exact
                  ? "Exactly right."
                  : close
                    ? "Close."
                    : off < 0
                      ? "It took longer than that."
                      : "It was quicker than that."}
              </strong>{" "}
              The first word came after {seconds(first)}. {WHY[round.id]}
            </p>
          )}
        </Outcome>

        <Actions
          phase={phase}
          go={!done ? "Send" : last ? READ_ON : "Next round"}
          onGo={(e) => {
            if (!done) placed ? start() : setAsked(true);
            else if (last) readOn(e);
            else onNext();
          }}
          onSkip={skip}
        >
          {/* Beside the button, so it doesn't push the button away. */}
          {!done && (
            <p
              aria-live="polite"
              className="flex-1 basis-48 text-sm text-pretty text-site-text-secondary"
            >
              {asked &&
                !placed &&
                "First, put the marker where you think the first word will appear."}
            </p>
          )}
          {done && last && (
            <Button
              type="button"
              variant="outline-strong"
              size="touch"
              onClick={onNext}
            >
              Start over
            </Button>
          )}
        </Actions>
      </div>
    </Lab>
  );
}

const WHY: Record<string, string> = {
  short:
    "The server had to read all 500 tokens of the letter before it could write one word.",
  "long-message":
    "Three times as much to read, about three times the wait. After that the words came as fast as before.",
  "long-answer":
    "The same wait as in round 1. A longer answer keeps the server writing for longer, but the first word doesn't wait for the rest.",
};

const blocksOf = (steps: ReturnType<typeof serve>["steps"]): Block[] =>
  steps.map((s) => ({
    from: s.from,
    to: s.to,
    tone: s.work[0].read > 0 ? "you-read" : "you-write",
  }));

/** The guess is a marker on the time line itself, over what the server did. */
function TimeLine({
  guess,
  placed,
  onGuess,
  onPlace,
  locked,
  blocks,
  first,
  now,
}: {
  guess: number;
  /** Touched at least once; until then the marker asks to be dragged. */
  placed: boolean;
  onGuess: (ms: number) => void;
  onPlace: () => void;
  locked: boolean;
  blocks: Block[];
  first: number;
  now: number;
}) {
  const share = Math.min(100, (now / SPAN) * 100);
  const place = (ms: number) => ms / SPAN;
  return (
    // Room at the sides, so the marker can sit on 0.
    <div className="px-2">
      <Slider.Root
        value={guess}
        onValueChange={onGuess}
        min={0}
        max={SPAN}
        step={500}
        largeStep={1000}
        disabled={locked}
        thumbAlignment="center"
      >
        {/* Not onValueChange: a tap on 0 changes nothing, but "at once" is a guess too. */}
        <Slider.Control
          onPointerDown={onPlace}
          // Capture: the slider stops its keys from bubbling.
          onKeyDownCapture={(e) => e.key !== "Tab" && onPlace()}
          className="relative flex h-16 w-full cursor-pointer touch-pan-y items-end select-none data-disabled:cursor-default"
        >
          <Slider.Track className="h-8 w-full rounded-sm bg-site-bg-secondary dark:bg-white/4">
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - share}% 0 0)` }}
            >
              {blocks.map((b) => (
                <span
                  key={b.from}
                  className={cn(
                    "absolute bottom-0 bg-site-accent forced-colors:bg-[CanvasText]",
                    b.tone === "you-read" ? "h-full" : "h-1/2",
                  )}
                  style={{
                    left: `${place(b.from) * 100}%`,
                    width: `max(1px, ${place(b.to - b.from) * 100}% - 1px)`,
                  }}
                />
              ))}
            </div>
          </Slider.Track>
          <Slider.Thumb
            aria-label="Your guess for the first word"
            getAriaValueText={(_, ms) =>
              !placed ? "no guess yet" : ms === 0 ? "at once" : seconds(ms)
            }
            className="group h-16 w-11 cursor-grab active:cursor-grabbing data-disabled:cursor-default"
          >
            <span
              aria-hidden
              className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-site-text forced-colors:bg-[Highlight]"
            />
            <span
              aria-hidden
              className={cn(
                "absolute top-0 rounded-md bg-site-text px-2 py-1 font-mono text-2xs whitespace-nowrap text-site-bg tabular-nums group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-site-accent forced-colors:border",
                // Near an end, the label grows away from it.
                place(guess) < 0.15
                  ? "left-1/2"
                  : place(guess) > 0.85
                    ? "right-1/2"
                    : "left-1/2 -translate-x-1/2",
              )}
            >
              {placed
                ? `my guess: ${guess === 0 ? "at once" : seconds(guess)}`
                : "drag me →"}
            </span>
          </Slider.Thumb>
        </Slider.Control>
      </Slider.Root>
      <Axis span={SPAN} />
      <p
        aria-hidden
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-site-text-secondary"
      >
        <Key className="h-3 w-3 bg-site-accent">reading your message</Key>
        <Key className="h-1.5 w-4 bg-[repeating-linear-gradient(90deg,var(--site-accent)_0_3px,transparent_3px_4px)]">
          writing, one bar for each word
        </Key>
        {now >= first && (
          <span className="font-mono text-2xs leading-4 text-site-accent-text tabular-nums">
            first word at {seconds(first)}
          </span>
        )}
      </p>
    </div>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("forced-colors:bg-[CanvasText]", className)} />
      {children}
    </span>
  );
}
