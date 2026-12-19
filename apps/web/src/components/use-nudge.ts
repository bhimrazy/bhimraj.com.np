"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { siteConfig } from "@/config/site";
import { capture } from "@/lib/analytics";
import {
  mayNudge,
  NUDGE_TIMING,
  type NudgeTrigger,
  nudgeLine,
  nudgeWait,
  readVisit,
  recordNudge,
} from "@/lib/feedback-nudge";
import { readMemory } from "@/lib/feedback-widget-storage";

/** Same rule as the launcher's `max-sm:[body:has([data-no-chat-launcher])_&]:hidden`. */
const launcherHidden = () =>
  window.matchMedia("(width < 40rem)").matches &&
  document.querySelector("[data-no-chat-launcher]") !== null;

/** Text entry has focus; a quiz radio or a button doesn't count. */
const isTyping = () =>
  document.activeElement?.matches(
    "textarea, [contenteditable='true'], input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=reset], [type=range])",
  ) ?? false;

/** Off the live site, `?nudge`, `?nudge=end` or `?nudge=back` shows a line at once. */
function previewLine(pathname: string): string | null {
  if (window.location.hostname === new URL(siteConfig.url).hostname)
    return null;
  const value = new URLSearchParams(window.location.search).get("nudge");
  if (value === null) return null;
  return nudgeLine(
    pathname,
    value === "end" ? "end" : "time",
    value === "back",
  );
}

/**
 * Schedules the launcher's note for each page (rules in feedback-nudge.ts).
 * `line` is what to show, or null; `hide` takes it away without counting as
 * a dismissal.
 */
export function useNudge(pathname: string, isOpen: () => boolean) {
  const [line, setLine] = useState<string | null>(null);
  const noteRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: restart per page
  useEffect(() => {
    setLine(null); // a note from the last page doesn't follow the visitor
    const preview = previewLine(pathname);
    if (preview) {
      const timer = window.setTimeout(() => setLine(preview), 500);
      return () => window.clearTimeout(timer);
    }
    const allowed = () => {
      const visit = readVisit();
      return visit && mayNudge(visit, pathname, readMemory()) ? visit : null;
    };
    if (!allowed()) return;

    let timer = 0;
    const startedAt = Date.now();
    const arm = (ms: number, trigger: NudgeTrigger) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fire(trigger), ms);
    };
    const onScroll = () => {
      if (Date.now() - startedAt < NUDGE_TIMING.endAfterMs) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // A page barely taller than the window has no end to read to.
      if (
        max > window.innerHeight / 2 &&
        window.scrollY / max >= NUDGE_TIMING.endAt
      )
        fire("end");
    };
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
    function fire(trigger: NudgeTrigger) {
      // Rechecked: another tab, the chat or a dismissal may have changed things.
      const visit = allowed();
      if (isOpen() || !visit) return stop();
      const wait = nudgeWait(visit);
      if (wait > 0) return arm(wait, trigger);
      if (
        launcherHidden() ||
        document.visibilityState !== "visible" ||
        isTyping()
      )
        return arm(NUDGE_TIMING.retryMs, trigger);
      stop();
      const nth = recordNudge(pathname);
      setLine(nudgeLine(pathname, trigger, visit.returning));
      capture("feedback_nudged", { trigger, nth });
    }

    arm(NUDGE_TIMING.afterMs, "time");
    window.addEventListener("scroll", onScroll, { passive: true });
    return stop;
  }, [pathname]);

  // It leaves on its own; while the pointer or focus is on it, check again later.
  const showing = line !== null;
  useEffect(() => {
    if (!showing) return;
    let timer = 0;
    const check = () => {
      if (noteRef.current?.matches(":hover, :focus-within"))
        timer = window.setTimeout(check, 2_000);
      else setLine(null);
    };
    timer = window.setTimeout(check, NUDGE_TIMING.showMs);
    return () => window.clearTimeout(timer);
  }, [showing]);

  const hide = useCallback(() => setLine(null), []);
  return { line, noteRef, hide };
}
