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
import { type Block, Key, type Lane, Ribbon } from "./ribbon";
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
  const last = at === ROUNDS.length - 1;
  const [setting, setSetting] = useState(round.start);
  const [tries, setTries] = useState<Try[]>([]);
  const outcome = useMemo(() => judge(round, setting), [round, setting]);
  const { result, end, rate, doneOk, rateOk } = outcome;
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
  // Not the one still playing: it would give the ending away.
  const seen = playing ? tries.filter((t) => t.key !== key) : tries;
  // A win stays won while the learner tries other settings.
  const solved = seen.some((t) => t.values.every((v) => v.ok));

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
      phase={phase}
      task={
        withDoor
          ? `Sixteen people again, but now some want long answers and some want short ones. You start with 4 seats, and the next group waits until all 4 are empty. ${seen.length === 0 ? "Let them in and watch the seats." : "Now change one thing."}`
          : "Sixteen people press send at the same moment. How many should the model write for at once? Choose a number of seats, then let people in."
      }
      note={
        !withDoor &&
        "If you have a seat, the model is writing your answer. Everyone in a seat gets one word, then everyone gets the next. If you don't have one, you wait."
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

      <div data-outcome className="space-y-5">
        {/* The empty seats have to be seen before they can be fixed. */}
        {(!withDoor || tries.length > 0) && (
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
        )}

        <Actions
          phase={phase}
          go="Let them in"
          onGo={go}
          onSkip={skip}
          quiet={solved}
        />

        <Outcome
          next={solved && (last ? "Start over" : "Next round")}
          onNext={onNext}
          finished={solved && last}
        >
          {done && (
            <Why
              round={round}
              setting={setting}
              outcome={outcome}
              tooMany={seen.some((t) => t.key === 8 * 2 + 1)}
            />
          )}
        </Outcome>
      </div>
      <div data-watch className="space-y-5">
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
          <div
            aria-hidden
            className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-site-text-secondary"
          >
            <span className="text-sm">Who sat in each seat</span>
            {done && lanes.some((l) => l.blocks.some(isEmpty)) && (
              <Key tone="empty">empty seat</Key>
            )}
            {done && !rateOk && (
              <Key tone="slow">words slower than {RATE} a second</Key>
            )}
          </div>
          <Ribbon
            lanes={lanes}
            span={SPAN}
            now={now}
            deadline={round.allDone}
            compact
          />
        </div>
      </div>

      <Tried
        columns={["Setting", "Everyone done", "Slowest words"]}
        tries={seen}
        current={key}
      />
    </Lab>
  );
}

const isEmpty = (b: Block) => b.tone === "empty";

const perSecond = (rate: number) => `${Math.round(rate)} a second`;

function Why({
  round,
  setting: { seats },
  outcome: { result, cause, empty, end, rate },
  tooMany,
}: {
  round: SeatsRound;
  setting: Setting;
  outcome: ReturnType<typeof judge>;
  /** Has already seen what newcomers do to 8 seats. */
  tooMany: boolean;
}) {
  const share = `${Math.round(empty * 100)}%`;
  const pause = seconds(Math.max(...result.people.map(longestPause)));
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
          done after {seconds(end)}, but one word for each of {seats} people
          takes {pause}. The slowest words came at {perSecond(rate)}, and this
          app promised {RATE}.
        </p>
      );
    case "arrivals":
      return (
        <p>
          <strong>Too many seats this time.</strong> Each time someone sits
          down, the model reads their question before anyone gets the next word.
          With {seats} seats, some words took {pause} to come, not the usual{" "}
          {seconds(stepMs(seats))}. The slowest person got {perSecond(rate)},
          and this app promised {RATE}.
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
            It isn't free. The model reads each newcomer's question before
            anyone gets the next word, so some words took {pause} to come.
            {!tooMany && " Try 8 seats and see what the newcomers do then."}
          </p>
        </>
      ) : (
        <>
          <p>
            <strong>Both promises kept.</strong> A word for one person takes{" "}
            {seconds(stepMs(1))}. A word for each of {seats} people takes{" "}
            {pause}, not {seats} times as long. Most of the work is done once
            and shared.
          </p>
          <p className="mt-2">
            The rest of the time went on reading: {seconds(result.steps[0].to)}{" "}
            for each group's questions, before their first word.
          </p>
        </>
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
