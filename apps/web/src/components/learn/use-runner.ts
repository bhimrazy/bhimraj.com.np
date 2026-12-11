"use client";

import { useEffect, useState } from "react";
import { createRunSession, type RunnerState } from "./run-session";

export type { RunMode, RunnerState } from "./run-session";

/** One block's runs; the logic lives in `createRunSession`. */
export function useRunner({ fresh = false }: { fresh?: boolean } = {}) {
  const [state, setState] = useState<RunnerState>({
    running: null,
    last: null,
    stale: false,
  });
  // One session per block: `fresh` is fixed by the lesson source.
  const [session] = useState(() =>
    createRunSession({ fresh, onChange: setState }),
  );
  useEffect(() => () => session.dispose(), [session]);

  return {
    ...state,
    run: session.run,
    stop: session.stop,
    edited: session.edited,
  };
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
