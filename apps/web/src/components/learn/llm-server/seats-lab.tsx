"use client";

import { useId, useMemo, useState } from "react";
import { ControlBar, Segmented } from "@/components/mdx/controls";
import { stepMs } from "@/lib/llm-server/cost";
import { seconds } from "@/lib/llm-server/format";
import {
  longestPause,
  type Person,
  type Run,
  wordsBy,
} from "@/lib/llm-server/run";
import {
  DOOR_ROUND,
  judge,
  RATE,
  rateOf,
  SEATS,
  SEATS_ROUND,
  type SeatsRound,
  type Setting,
  SPAN,
} from "@/lib/llm-server/seats";
import { Actions, Goals, Lab, Outcome } from "./lab";
import { LABS } from "./labs";
import { type Lane, Ribbon } from "./ribbon";
import { Tried, type Try } from "./tried";
import { useRun } from "./use-run";

const ROUNDS = [SEATS_ROUND, DOOR_ROUND];

/** Sixteen people ask at once: how many seats, then who takes a free one. */
export function SeatsLab() {
  const [turn, setTurn] = useState(0);
  return (
    <RoundLab
      key={turn}
      at={turn % ROUNDS.length}
      moved={turn > 0}
      onNext={() => setTurn(turn + 1)}
    />
  );
}

function RoundLab({
  at,
  moved,
  onNext,
}: {
  at: number;
  moved: boolean;
  onNext: () => void;
}) {
  const round = ROUNDS[at];
  const [setting, setSetting] = useState(round.start);
  const [tries, setTries] = useState<Try[]>([]);
  const outcome = useMemo(() => judge(round, setting), [round, setting]);
  const { result, end, rate, doneOk, rateOk, cause } = outcome;
  const { phase, now, start, skip, reset } = useRun(end);
  const { seats, door } = setting;
  const done = phase === "done";
  const lanes = useMemo(
    () => lanesOf(result, seats, done),
    [result, seats, done],
  );
  const caption = useId();
  const playing = phase === "playing";
  const key = seats * 2 + (door === "open" ? 1 : 0);
  const withDoor = round.id === "door";

  const set = (change: Partial<Setting>) => {
    if (playing) return;
    setSetting({ ...setting, ...change });
    reset();
  };
  const go = () => {
    setTries((all) => [
      ...all.filter((t) => t.key !== key),
      {
        key,
        setting: `${seats} ${seats === 1 ? "seat" : "seats"}${withDoor ? (door === "open" ? ", next one in" : ", wait for all") : ""}`,
        values: [
          { text: seconds(end), ok: doneOk },
          { text: perSecond(rate), ok: rateOk },
        ],
      },
    ]);
    start();
  };

  return (
    <Lab
      title={LABS.SeatsLab.title}
      round={`Round ${at + 1} of ${ROUNDS.length}`}
      focusTask={moved}
      task={
        withDoor
          ? "Sixteen people again, but now some want long answers and some want short ones. You also decide what happens when a seat empties. Keep both promises."
          : "Sixteen people ask a question at the same moment. A seat is a place in the model's next step. Choose how many seats keep both promises, then let people in."
      }
    >
      <Goals
        goals={[
          {
            text: `Everyone has their whole answer within ${round.allDone / 1000} seconds`,
            got: seconds(end),
            ok: done ? doneOk : undefined,
          },
          {
            text: `Everyone gets at least ${RATE} words a second, once theirs start`,
            got: perSecond(rate),
            ok: done ? rateOk : undefined,
          },
        ]}
      />

      <ControlBar className="gap-x-6">
        <span className="flex flex-wrap items-center gap-2">
          Seats
          <Segmented
            label="Seats"
            className="max-sm:*:min-w-10"
            disabled={playing}
            value={String(seats)}
            options={SEATS.map((n) => ({ value: String(n), label: n }))}
            onChange={(v) => set({ seats: Number(v) })}
          />
        </span>
        {withDoor && (
          <span className="flex flex-wrap items-center gap-2">
            When a seat empties
            <Segmented
              label="When a seat empties"
              disabled={playing}
              value={door}
              options={[
                { value: "shut", label: "wait for all" },
                { value: "open", label: "next one in" },
              ]}
              onChange={(v) => set({ door: v })}
            />
          </span>
        )}
      </ControlBar>

      <Actions phase={phase} go="Let them in" onGo={go} onSkip={skip} />

      <Outcome
        next={
          done &&
          cause === "kept" &&
          (at === ROUNDS.length - 1 ? "Start over" : "Next round")
        }
        onNext={onNext}
      >
        {done && <Why round={round} setting={setting} outcome={outcome} />}
      </Outcome>
      <div>
        <p id={caption} className="mb-2 text-sm text-site-text-secondary">
          {phase === "ready"
            ? "Words in each person's answer"
            : "Seconds until each person's answer was done"}
        </p>
        <ul className="grid grid-cols-8 gap-1.5" aria-labelledby={caption}>
          {result.people.map((p) => (
            <PersonChip
              key={p.id}
              person={p}
              now={now}
              started={phase !== "ready"}
            />
          ))}
        </ul>
      </div>

      <div>
        <Ribbon
          lanes={lanes}
          span={SPAN}
          now={now}
          deadline={round.allDone}
          compact
        />
        {done && !rateOk && (
          <p
            aria-hidden
            className="mt-2 flex items-center gap-1.5 text-xs text-site-text-secondary"
          >
            <span className="h-3 w-5 rounded-sm border border-dashed border-site-danger bg-site-danger/10" />
            words slower than {RATE} a second
          </p>
        )}
      </div>

      <Tried
        columns={["Setting", "Everyone done", "Slowest words"]}
        // Not while it plays: the table would give the ending away.
        tries={playing ? tries.filter((t) => t.key !== key) : tries}
        current={key}
      />
    </Lab>
  );
}

const perSecond = (rate: number) => `${Math.round(rate)} a second`;

function Why({
  round,
  setting: { seats },
  outcome: { result, cause, empty, end, rate },
}: {
  round: SeatsRound;
  setting: Setting;
  outcome: ReturnType<typeof judge>;
}) {
  const share = `${Math.round(empty * 100)}%`;
  const pause = `${Math.round(Math.max(...result.people.map(longestPause)))} ms`;
  switch (cause) {
    case "few":
      return (
        <p>
          <strong>Too few at once.</strong> The last people sat waiting with
          nothing on their screens, and everyone was done only after{" "}
          {seconds(end)}.
        </p>
      );
    case "empty":
      return (
        <p>
          <strong>Empty seats.</strong> Whoever had a short answer left early,
          and nobody could sit down until the longest answer in the group was
          done. Seats stood empty for {share} of the time.
        </p>
      );
    case "many":
      return (
        <p>
          <strong>Quicker for the group, slower for each.</strong> Everyone was
          done after {seconds(end)}, but one word for {seats} people takes{" "}
          {pause}. The slowest words came at {perSecond(rate)}, and this app
          promised {RATE}.
        </p>
      );
    case "arrivals":
      return (
        <p>
          <strong>Quicker for the group, slower for each.</strong> With {seats}{" "}
          seats a word already takes {Math.round(stepMs(seats))} ms. Each time
          someone sits down, their question is read in the same step as
          everyone's next word, and some words took {pause} to come. The slowest
          person got {perSecond(rate)}, and this app promised {RATE}.
        </p>
      );
    case "kept":
      return round.id === "door" ? (
        <>
          <p>
            <strong>Both promises kept.</strong> Short answers leave early, and
            someone else sits down in the next step. Seats stood empty for only{" "}
            {share} of the time.
          </p>
          <p className="mt-2">
            It isn't free. The newcomer's question is read in the same step as
            everyone's next word, so some words took {pause} to come. These
            questions are short. The next lesson has a long one.
          </p>
        </>
      ) : (
        <p>
          <strong>Both promises kept.</strong> A word for {seats} people takes{" "}
          {pause}, not {seats} × 40. The big part of the cost is paid once and
          shared.
        </p>
      );
  }
}

/** Who sat where, and when each seat stood empty. `judged` marks slow answers. */
function lanesOf(result: Run, seats: number, judged: boolean): Lane[] {
  return Array.from({ length: seats }, (_, seat) => {
    const stays = result.people
      .filter((p) => p.seat === seat)
      .map((p) => ({
        id: p.id,
        tone:
          judged && rateOf(p) < RATE ? ("slow" as const) : ("seat" as const),
        from:
          result.steps.find((s) => s.work.some((w) => w.id === p.id))?.from ??
          0,
        to: p.words.at(-1) ?? 0,
      }))
      .sort((a, b) => a.from - b.from);
    const blocks: Lane["blocks"] = [];
    let free = 0;
    for (const s of stays) {
      if (s.from > free) {
        blocks.push({ from: free, to: s.from, tone: "empty" });
      }
      blocks.push({ from: s.from, to: s.to, tone: s.tone, label: s.id });
      free = s.to;
    }
    if (free < result.end) {
      blocks.push({ from: free, to: result.end, tone: "empty" });
    }
    return { name: `Seat ${seat + 1}`, blocks };
  });
}

/** One person: fills up as their answer is written. */
function PersonChip({
  person,
  now,
  started,
}: {
  person: Person;
  now: number;
  started: boolean;
}) {
  const total = person.words.length;
  const wrote = started ? wordsBy(person, now) : 0;
  return (
    <li className="text-center">
      <span className="relative flex h-10 items-center justify-center overflow-hidden rounded-md border border-site-border font-mono text-xs text-site-text dark:border-white/8">
        <span
          aria-hidden
          className="absolute inset-0 origin-bottom bg-site-accent/25 forced-colors:bg-[Highlight]"
          style={{ transform: `scaleY(${wrote / total})` }}
        />
        <span className="relative">{person.id}</span>
      </span>
      <span className="mt-1 block h-4 font-mono text-3xs leading-4 text-site-text-secondary tabular-nums">
        {!started
          ? total
          : wrote === total && ((person.words.at(-1) ?? 0) / 1000).toFixed(1)}
      </span>
    </li>
  );
}
