import { stepMs } from "./cost";
import { type Person, type Policy, type Request, type Run, run } from "./run";

const people = (writes: number[]): Request[] =>
  writes.map((write, i) => ({
    id: String.fromCharCode(65 + i),
    read: 20,
    write,
  }));

export type Setting = Pick<Policy, "seats" | "door">;

export type SeatsRound = {
  id: "seats" | "door";
  requests: Request[];
  /** Everyone's answer is finished within this. */
  allDone: number;
  start: Setting;
};

export const SEATS = [1, 2, 4, 8, 16] as const;

/** Nobody's words come slower than this, pauses included. */
export const RATE = 15;

/** Same questions, same length of answer: only the number of seats matters. */
export const SEATS_ROUND: SeatsRound = {
  id: "seats",
  requests: people(new Array(16).fill(20)),
  allDone: 4000,
  start: { seats: 1, door: "open" },
};

/** Answers of different lengths: now it matters who takes a free seat, and when. */
export const DOOR_ROUND: SeatsRound = {
  id: "door",
  requests: people([
    60, 12, 16, 14, 20, 12, 24, 18, 14, 50, 12, 20, 16, 12, 22, 14,
  ]),
  allDone: 5500,
  // Only the door is wrong, so one change fixes it.
  start: { seats: 4, door: "shut" },
};

/** The time line's length, in ms: every setting fits. */
export const SPAN = 15_000;

export const serve = (round: SeatsRound, setting: Setting): Run =>
  run(round.requests, { ...setting, piece: 512 });

/** Words a second, from a person's first word to their last. */
export const rateOf = ({ words }: Person) =>
  ((words.length - 1) * 1000) / (words[words.length - 1] - words[0]);

/** Share of seat time with nobody in the seat, from start to finish. */
function emptyShare(result: Run, seats: number): number {
  const busy = result.steps.reduce(
    (ms, s) => ms + s.work.length * (s.to - s.from),
    0,
  );
  return 1 - busy / (seats * result.end);
}

/**
 * Why a setting ends as it does:
 * - `few`: too slow in all, and filling free seats would not save it.
 * - `empty`: too slow in all, only because free seats wait.
 * - `many`: too slow for each, even in a step where everyone writes.
 * - `arrivals`: too slow for each, only because newcomers are read in between.
 */
type Cause = "kept" | "few" | "empty" | "many" | "arrivals";

export function judge(round: SeatsRound, setting: Setting) {
  const result = serve(round, setting);
  const rate = Math.min(...result.people.map(rateOf));
  const doneOk = result.end <= round.allDone;
  const rateOk = rate >= RATE;
  const filled = serve(round, { ...setting, door: "open" });
  const cause: Cause = !doneOk
    ? filled.end <= round.allDone
      ? "empty"
      : "few"
    : !rateOk
      ? 1000 / stepMs(setting.seats) >= RATE
        ? "arrivals"
        : "many"
      : "kept";
  return {
    result,
    end: result.end,
    rate,
    empty: emptyShare(result, setting.seats),
    doneOk,
    rateOk,
    cause,
  };
}
