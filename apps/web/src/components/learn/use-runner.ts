"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type RunContext,
  type RunOutcome,
  recordedResult,
  runOutcome,
} from "./run-view";
import {
  createRunner,
  type RecordedOutput,
  type RunRequest,
} from "./runner/playground";

const COOLDOWN_MS = 1_000;
/** Faster than this, the runner reused the last result; a time would mislead. */
const REUSED_MS = 60;

export type RunMode = "run" | "check";

type LastRun = {
  outcome: RunOutcome;
  mode: RunMode;
  /** The learner code the result belongs to. */
  code: string;
};

export type RunnerState = {
  /** Set while a request is in flight. */
  running: { mode: RunMode; startedAt: number } | null;
  last: LastRun | null;
  /** The code changed since `last`. */
  stale: boolean;
};

/**
 * One block's runs: one request at a time, abort on Stop or unmount, and the
 * previous result kept (dimmed when stale) until the next one replaces it.
 * `fresh` is for code whose output changes from run to run (HashMap order):
 * no recorded output and no reuse of the last result.
 */
export function useRunner({ fresh = false }: { fresh?: boolean } = {}) {
  const [state, setState] = useState<RunnerState>({
    running: null,
    last: null,
    stale: false,
  });
  const runner = useRef<ReturnType<typeof createRunner> | null>(null);
  const readyAt = useRef(0);
  const busy = useRef(false);

  useEffect(() => () => runner.current?.cancel(), []);

  const run = useCallback(
    async (
      request: RunRequest,
      ctx: Omit<RunContext, "elapsedMs" | "offline" | "mode">,
      opts: { mode: RunMode; code: string; recorded?: RecordedOutput },
    ): Promise<RunOutcome | null> => {
      if (busy.current) return null;
      const full = { ...ctx, mode: opts.mode };

      if (opts.recorded && !fresh) {
        const outcome = runOutcome(recordedResult(opts.recorded), full);
        if (outcome) {
          outcome.recorded = `Recorded on Rust ${opts.recorded.rustVersion}`;
          setState({
            running: null,
            last: { outcome, mode: opts.mode, code: opts.code },
            stale: false,
          });
        }
        return outcome;
      }

      busy.current = true;
      setState((s) => ({
        ...s,
        running: { mode: opts.mode, startedAt: Date.now() },
      }));
      if (fresh || !runner.current) {
        runner.current?.cancel();
        // A new runner forgets the last result; the cooldown is kept here.
        runner.current = createRunner({ cooldownMs: fresh ? 0 : COOLDOWN_MS });
        const wait = readyAt.current - Date.now();
        if (fresh && wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
      const current = runner.current;
      const started = performance.now();
      const result = await current.run(request);
      const elapsed = performance.now() - started;
      busy.current = false;
      readyAt.current = Date.now() + COOLDOWN_MS;

      if (result.kind === "cancelled") {
        if (runner.current === current) {
          setState((s) => ({ ...s, running: null }));
        }
        return null;
      }
      const outcome = runOutcome(result, {
        ...full,
        elapsedMs: elapsed < REUSED_MS ? undefined : elapsed,
        offline: typeof navigator !== "undefined" && !navigator.onLine,
      });
      setState(
        outcome
          ? {
              running: null,
              last: { outcome, mode: opts.mode, code: opts.code },
              stale: false,
            }
          : (s) => ({ ...s, running: null }),
      );
      return outcome;
    },
    [fresh],
  );

  const stop = useCallback(() => {
    runner.current?.cancel();
    busy.current = false;
    setState((s) => ({ ...s, running: null }));
  }, []);

  /** Call on every edit: the result on screen no longer matches the code. */
  const edited = useCallback((code: string) => {
    setState((s) =>
      s.last && !s.stale && s.last.code !== code ? { ...s, stale: true } : s,
    );
  }, []);

  return { ...state, run, stop, edited };
}

const PHASES = [
  { after: 0, text: "Sending to the Rust Playground" },
  {
    after: 1_000,
    text: "Compiling. Rust compiles before it runs; this takes a few seconds.",
  },
  { after: 6_000, text: "Still working. The playground is busy." },
];

/** The status line while a run is in flight; says the compile step out loud. */
export function useRunPhase(startedAt: number | null): string {
  // Not Date.now() here: prerendering forbids reading the clock in render.
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    const timers = PHASES.slice(1).map((p) =>
      window.setTimeout(
        () => setNow(Date.now()),
        Math.max(0, startedAt + p.after - Date.now()),
      ),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [startedAt]);
  if (startedAt === null) return "";
  const elapsed = Math.max(now, startedAt) - startedAt;
  return PHASES.filter((p) => elapsed >= p.after).at(-1)?.text ?? "";
}
