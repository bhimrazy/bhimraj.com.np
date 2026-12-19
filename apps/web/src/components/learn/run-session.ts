import {
  type RunContext,
  type RunOutcome,
  recordedResult,
  runOutcome,
} from "./run-view";
import {
  createRunner,
  type PlaygroundFailure,
  playgroundFailure,
  type RecordedOutput,
  type RunRequest,
} from "./runner/playground";

const COOLDOWN_MS = 1_000;
/** Faster than this, the runner reused the last result; a time would mislead. */
const REUSED_MS = 60;

type RunMode = "run" | "check";

/** A Stop this soon after the start is the tail of a double-click. */
const STOP_GRACE_MS = 400;

/**
 * Whether a click on the Run/Check button (which turns into Stop while a run
 * is in flight) means Stop. A double-click starts a run and must not cancel it.
 */
export function meansStop(
  click: { detail: number; at: number },
  startedAt: number,
) {
  return click.detail <= 1 && click.at - startedAt >= STOP_GRACE_MS;
}

type LastRun = {
  outcome: RunOutcome;
  mode: RunMode;
  /** The learner code the result belongs to. */
  code: string;
  /** The runner answered from its last result: the same code ran again. */
  reused: boolean;
  /** Counts results, so a repeated identical one still registers as new. */
  seq: number;
};

export type RunnerState = {
  /** Set while a request is in flight. */
  running: { mode: RunMode; startedAt: number } | null;
  last: LastRun | null;
  /** The code in the editor is not the code `last` ran. */
  stale: boolean;
};

export type RunOptions = {
  mode: RunMode;
  code: string;
  recorded?: RecordedOutput;
};

type Runner = ReturnType<typeof createRunner>;

/**
 * One block's runs, without React: one request at a time, abort on Stop or
 * dispose, and the previous result kept until the next one replaces it.
 * `fresh` is for code whose output changes from run to run (HashMap order):
 * no recorded output and no reuse of the last result.
 *
 * `onFailure` hears about runs the Playground failed (see `playgroundFailure`).
 *
 * Every `run()` takes a generation; Stop and dispose bump it, and a run
 * that wakes up from an await under an older generation leaves the state
 * alone. That is what keeps a cancelled run from clearing a newer one.
 */
export function createRunSession({
  fresh = false,
  onChange,
  onFailure,
  makeRunner = createRunner,
  now = Date.now,
  clock = () => performance.now(),
  online = () => typeof navigator === "undefined" || navigator.onLine,
}: {
  fresh?: boolean;
  onChange: (state: RunnerState) => void;
  onFailure?: (reason: PlaygroundFailure) => void;
  makeRunner?: (opts: { cooldownMs: number }) => Runner;
  now?: () => number;
  clock?: () => number;
  online?: () => boolean;
}) {
  let state: RunnerState = { running: null, last: null, stale: false };
  let runner: Runner | null = null;
  let generation = 0;
  let readyAt = 0;
  let seq = 0;
  let latest: string | null = null;

  const set = (next: Partial<RunnerState>) => {
    state = { ...state, ...next };
    onChange(state);
  };

  const land = (outcome: RunOutcome, opts: RunOptions, reused: boolean) => {
    seq += 1;
    set({
      running: null,
      last: { outcome, mode: opts.mode, code: opts.code, reused, seq },
      stale: latest !== null && latest !== opts.code,
    });
  };

  return {
    get state() {
      return state;
    },

    async run(
      request: RunRequest,
      ctx: Omit<RunContext, "elapsedMs" | "offline" | "mode">,
      opts: RunOptions,
    ): Promise<RunOutcome | null> {
      if (state.running) return null;
      const full = { ...ctx, mode: opts.mode };
      latest = opts.code;

      if (opts.recorded && !fresh) {
        const outcome = runOutcome(recordedResult(opts.recorded), full);
        if (outcome) {
          outcome.recorded = `Recorded on Rust ${opts.recorded.rustVersion}`;
          land(outcome, opts, false);
        }
        return outcome;
      }

      const mine = ++generation;
      set({ running: { mode: opts.mode, startedAt: now() } });
      if (fresh || !runner) {
        runner?.cancel();
        // A new runner forgets the last result; the cooldown is kept here.
        runner = makeRunner({ cooldownMs: fresh ? 0 : COOLDOWN_MS });
        const wait = readyAt - now();
        if (fresh && wait > 0) {
          await new Promise((r) => setTimeout(r, wait));
          if (mine !== generation) return null;
        }
      }
      const started = clock();
      const result = await runner.run(request);
      if (mine !== generation) return null;
      const elapsed = clock() - started;
      const reused = !fresh && elapsed < REUSED_MS;
      if (!reused) readyAt = now() + COOLDOWN_MS;

      if (result.kind === "cancelled") {
        set({ running: null });
        return null;
      }
      const offline = !online();
      const failure = playgroundFailure(result, offline);
      if (failure) onFailure?.(failure);
      const outcome = runOutcome(result, {
        ...full,
        elapsedMs: reused ? undefined : elapsed,
        offline,
      });
      // Otherwise a repeat run looks like nothing happened.
      if (outcome && reused)
        outcome.status += ". Nothing changed since the last run.";
      if (outcome) land(outcome, opts, reused);
      else set({ running: null });
      return outcome;
    },

    stop() {
      generation += 1;
      runner?.cancel();
      if (state.running) set({ running: null });
    },

    /** Call on every edit: the result on screen may no longer match the code. */
    edited(code: string) {
      latest = code;
      const stale = state.last !== null && state.last.code !== code;
      if (stale !== state.stale) set({ stale });
    },

    dispose() {
      generation += 1;
      runner?.cancel();
    },
  };
}
