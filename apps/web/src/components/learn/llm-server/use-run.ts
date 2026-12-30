"use client";

import { useCallback, useState } from "react";
import { usePrefersReducedMotion, useTimeline } from "@/components/mdx/hooks";

export type Phase = "ready" | "playing" | "done";

/**
 * Plays a run of `length` ms at real speed, because the wait is the lesson.
 * With reduced motion it goes straight to the finished picture.
 */
export function useRun(length: number) {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = useState<Phase>("ready");
  const [time, setTime] = useTimeline(length, 1000, phase === "playing", () =>
    setPhase("done"),
  );
  const start = useCallback(() => {
    setTime(0);
    setPhase(reduced ? "done" : "playing");
  }, [reduced, setTime]);
  const skip = useCallback(() => setPhase("done"), []);
  const reset = useCallback(() => setPhase("ready"), []);
  const now = phase === "ready" ? 0 : phase === "done" ? length : time;
  return { phase, now, start, skip, reset };
}
