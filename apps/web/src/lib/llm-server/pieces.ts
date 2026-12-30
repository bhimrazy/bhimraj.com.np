import { stepMs } from "./cost";
import { firstWord, longestPause, type Run, run } from "./run";
import { BEES, BEN, words } from "./texts";

/** Tokens in the report Ben pastes. */
export const REPORT = 2048;
/** When Ben sends it, in ms after you ask your question. */
export const BEN_AT = 1000;

/** The report whole, then every piece cut in half, again and again. */
export const PIECES = [2048, 1024, 512, 256, 128, 64, 32] as const;

/** Your answer never stops for longer than this. */
export const PAUSE_MS = 500;
/** Ben's first word arrives within this. */
export const BEN_MS = 7500;

export function serve(piece: number): Run {
  return run(
    [
      { id: "you", read: 20, write: words(BEES).length },
      { id: "ben", read: REPORT, write: words(BEN).length, at: BEN_AT },
    ],
    { seats: 2, door: "open", piece },
  );
}

/** The time line's length, in ms: whole seconds, and every cut fits. */
export const SPAN =
  Math.ceil(Math.max(...PIECES.map((p) => serve(p).end)) / 1000) * 1000;

export function judge(piece: number) {
  const result = serve(piece);
  const [you, ben] = result.people;
  const pause = longestPause(you);
  const wait = firstWord(ben);
  const pauseOk = pause <= PAUSE_MS;
  const waitOk = wait <= BEN_MS;
  return {
    result,
    pause,
    wait,
    /** Your words a second while the report is read. */
    slowed: 1000 / stepMs(piece + 1),
    pauseOk,
    waitOk,
    ok: pauseOk && waitOk,
  };
}
