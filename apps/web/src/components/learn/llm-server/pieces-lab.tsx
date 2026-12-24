"use client";

import { useMemo, useState } from "react";
import { ControlBar } from "@/components/mdx/controls";
import { Button } from "@/components/ui/button";
import { STEP_MS } from "@/lib/llm-server/cost";
import { count, seconds } from "@/lib/llm-server/format";
import {
  BEN_AT,
  BEN_MS,
  judge,
  PAUSE_MS,
  PIECES,
  REPORT,
  SPAN,
} from "@/lib/llm-server/pieces";
import { firstWord, wordsBy } from "@/lib/llm-server/run";
import { BEES, BEN } from "@/lib/llm-server/texts";
import { cn } from "@/lib/utils";
import { Answer, Chat, Message } from "./chat";
import { Actions, Goals, Lab, Outcome } from "./lab";
import { LABS } from "./labs";
import { lanesOf } from "./pieces-lanes";
import { Ribbon } from "./ribbon";
import { Tried, type Try } from "./tried";
import { useRun } from "./use-run";

/** Your answer is streaming when Ben pastes a long report. See it freeze, then cut the report. */
export function PiecesLab() {
  const [cutting, setCutting] = useState(false);
  return (
    <RoundLab
      key={String(cutting)}
      cutting={cutting}
      onNext={() => setCutting(true)}
    />
  );
}

/** One row of "What you tried". */
function tryOf(piece: number): Try {
  const { pause, wait, pauseOk, waitOk } = judge(piece);
  return {
    key: piece,
    setting: piece === REPORT ? "whole" : `${REPORT / piece} pieces`,
    values: [
      { text: seconds(pause), ok: pauseOk },
      { text: seconds(wait), ok: waitOk },
    ],
  };
}

function RoundLab({
  cutting,
  onNext,
}: {
  /** Round 2: the learner runs the server. Before that they only watch. */
  cutting: boolean;
  onNext: () => void;
}) {
  const [cuts, setCuts] = useState(0);
  // Round 1 was the report sent whole.
  const [tries, setTries] = useState<Try[]>(cutting ? [tryOf(REPORT)] : []);
  const piece = PIECES[cuts];
  const pieces = REPORT / piece;
  const { result, pause, wait, slowed, pauseOk, waitOk, ok } = useMemo(
    () => judge(piece),
    [piece],
  );
  const { phase, now, start, skip, reset } = useRun(result.end);
  const lanes = useMemo(() => lanesOf(result), [result]);
  const [you, ben] = result.people;
  const started = phase !== "ready";
  const playing = phase === "playing";
  const done = phase === "done";
  // Not the one still playing: it would give the ending away.
  const seen = playing ? tries.filter((t) => t.key !== piece) : tries;
  // A win stays won while the learner tries other sizes.
  const solved = seen.some((t) => t.values.every((v) => v.ok));

  const yours = started ? wordsBy(you, now) : 0;
  const bens = started ? wordsBy(ben, now) : 0;
  const still = yours > 0 ? now - you.words[yours - 1] : 0;
  const frozen = playing && still > PAUSE_MS && yours < you.words.length;
  const read = started
    ? result.steps
        .filter((s) => s.to <= now)
        .reduce(
          (n, s) => n + (s.work.find((w) => w.id === "ben")?.read ?? 0),
          0,
        )
    : 0;

  const cut = (to: number) => {
    if (playing || to < 0 || to >= PIECES.length) return;
    setCuts(to);
    reset();
  };
  const go = () => {
    setTries((all) => [...all.filter((t) => t.key !== piece), tryOf(piece)]);
    start();
  };

  return (
    <Lab
      title={LABS.PiecesLab.title}
      round={`Round ${cutting ? 2 : 1} of 2`}
      focusTask={cutting}
      phase={phase}
      task={
        cutting
          ? "Now you run the server. It can read Ben's report in pieces, one piece at a time, and write you a word in between. Cut the report until both promises hold."
          : "You asked about bees, and the answer is coming in. Then Ben, who uses the same server, pastes a long report. Send both messages and watch your own chat."
      }
    >
      {cutting && (
        <Goals
          goals={[
            {
              text: `Your answer never stops for more than half a second`,
              got: seconds(pause),
              ok: done ? pauseOk : undefined,
            },
            {
              text: `Ben gets his first word within ${BEN_MS / 1000} seconds`,
              got: seconds(wait),
              ok: done ? waitOk : undefined,
            },
          ]}
        />
      )}

      <div data-outcome className="space-y-5">
        {cutting && (
          <div>
            <p className="mb-2 text-sm text-site-text-secondary">
              Ben's report, as the server will read it
            </p>
            <div
              role="img"
              aria-label={
                pieces === 1
                  ? `Ben's report in one piece of ${count(piece)} tokens`
                  : `Ben's report in ${pieces} pieces of ${piece} tokens`
              }
              className="flex h-8 gap-0.5"
            >
              {Array.from({ length: pieces }, (_, i) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: identical pieces, in order
                  key={i}
                  className={cn(
                    "min-w-0 flex-1 rounded-[1px] border border-site-info",
                    (i + 1) * piece <= read
                      ? "bg-site-info forced-colors:bg-[Highlight]"
                      : "bg-site-info/15",
                  )}
                />
              ))}
            </div>
            <ControlBar className="mt-2.5">
              <Button
                type="button"
                variant="figure"
                size="sm"
                className="pointer-coarse:h-11"
                aria-disabled={playing || cuts === PIECES.length - 1}
                onClick={() => cut(cuts + 1)}
              >
                Cut every piece in half
              </Button>
              <Button
                type="button"
                variant="figure"
                size="sm"
                className="pointer-coarse:h-11"
                aria-disabled={playing || cuts === 0}
                onClick={() => cut(cuts - 1)}
              >
                Undo a cut
              </Button>
              <span aria-live="polite" className="tabular-nums">
                {pieces === 1
                  ? `whole: ${count(piece)} tokens`
                  : `${pieces} pieces of ${count(piece)} tokens`}
              </span>
            </ControlBar>
          </div>
        )}

        <Actions
          phase={phase}
          go="Send both"
          onGo={go}
          onSkip={skip}
          quiet={cutting ? solved : done}
        />

        <Outcome
          next={!cutting && done && "Next round"}
          onNext={onNext}
          finished={cutting && solved}
        >
          {done && (
            <p>
              {!cutting ? (
                <>
                  <strong>Your answer stopped for {seconds(pause)}.</strong> You
                  did nothing wrong. The server was reading Ben's report, and it
                  finished all of it before it wrote your next word.
                </>
              ) : ok ? (
                <>
                  <strong>Both promises kept.</strong> The server now reads{" "}
                  {count(piece)} tokens of the report, writes you one word, and
                  goes on like that. You still slowed to {slowed.toFixed(1)}{" "}
                  words a second until Ben's answer began, because the report
                  still has to be read.
                  {seen.every((t) => t.values[1].ok) &&
                    " Now cut it smaller still, and see who has to wait."}
                </>
              ) : pauseOk ? (
                <>
                  <strong>Now Ben waits too long.</strong> Starting a piece
                  takes {seconds(STEP_MS)}, however small it is, and {pieces}{" "}
                  pieces start {pieces} times.
                </>
              ) : (
                <>
                  <strong>
                    Your answer {pieces === 1 ? "" : "still "}stopped for{" "}
                    {seconds(pause)}
                    {pieces === 1 ? "." : " at a time."}
                  </strong>{" "}
                  {pieces === 1
                    ? "The report is still in one piece."
                    : `That is how long one piece of ${count(piece)} tokens takes to read.`}
                </>
              )}
            </p>
          )}
        </Outcome>
      </div>

      <div data-watch className="grid gap-3 sm:grid-cols-[3fr_2fr]">
        <Chat name="You" tone="you">
          <Message>How do bees find flowers?</Message>
          <Answer
            text={BEES}
            shown={yours}
            className="max-sm:text-xs max-sm:leading-relaxed"
            live={
              frozen && (
                <span className="text-site-danger">
                  stopped for {seconds(still)}
                </span>
              )
            }
            after="done"
          />
        </Chat>
        <Chat name="Ben" tone="ben">
          <div className={cn(started && now < BEN_AT && "invisible")}>
            <Message file={`report.txt, ${count(REPORT)} tokens`}>
              What changed this year?
            </Message>
          </div>
          <Answer
            text={BEN}
            shown={bens}
            className="max-sm:text-xs max-sm:leading-relaxed"
            live={
              started && now >= BEN_AT && bens === 0
                ? `waiting ${seconds(now - BEN_AT)}`
                : null
            }
            after={`first word after ${seconds(firstWord(ben))}`}
          />
        </Chat>
      </div>

      <Ribbon lanes={lanes} span={SPAN} now={now} />

      <Tried
        columns={["Report", "Your longest pause", "Ben's first word"]}
        tries={seen}
        current={piece}
      />
    </Lab>
  );
}
