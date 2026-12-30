"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { siteConfig } from "@/config/site";
import { capture } from "@/lib/analytics";
import {
  isReadingPage,
  mayNudge,
  NUDGE_TIMING,
  nudgeLine,
  type NudgeTrigger,
  nudgeWait,
  readVisit,
  recordNudge,
  shareSeen,
} from "@/lib/feedback-nudge";
import { readMemory } from "@/lib/feedback-widget-storage";

/** Same rule as the launcher's `max-sm:` and `short:` classes. */
const launcherHidden = () =>
  window.matchMedia("(width < 40rem), (height <= 520px)").matches &&
  document.querySelector("[data-no-chat-launcher]") !== null;

/** Text entry has focus; a quiz radio or a button doesn't count. An iframe
 * (giscus comments, a video) might be either, so it counts. */
const isTyping = () =>
  document.activeElement?.matches(
    "iframe, textarea, [contenteditable='true'], input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=reset], [type=range])",
  ) ?? false;

/** The note would come up behind a full-window dialog, unseen. */
const covered = () => document.querySelector("[data-full-window]") !== null;

type Note = { line: string; trigger: NudgeTrigger; nth: number };

/** Off the live site, `?nudge`, `?nudge=end` or `?nudge=back` shows a line at once. */
function previewNote(pathname: string): Note | null {
  if (window.location.hostname === new URL(siteConfig.url).hostname)
    return null;
  const value = new URLSearchParams(window.location.search).get("nudge");
  if (value === null) return null;
  const trigger = value === "end" ? "end" : "time";
  return {
    line: nudgeLine(pathname, trigger, value === "back"),
    trigger,
    nth: 0,
  };
}

/**
 * Schedules the launcher's note for each page (rules in feedback-nudge.ts).
 * `note` is what shows, or null; `hide` takes it away without counting as a
 * dismissal.
 */
export function useNudge(pathname: string, isOpen: () => boolean) {
  const [note, setNote] = useState<Note | null>(null);
  const noteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNote(null); // a note from the last page doesn't follow the visitor
    const preview = previewNote(pathname);
    if (preview) {
      const timer = window.setTimeout(() => setNote(preview), 500);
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
    const reading = isReadingPage(pathname);
    // What a visible tab waits for; a post or lesson has nothing until it's read far enough.
    let due: NudgeTrigger | null = reading ? null : "time";
    const onScroll = () => {
      if (Date.now() - startedAt < NUDGE_TIMING.scrollAfterMs) return;
      if (reading) {
        const box = document
          .querySelector("[data-reading]")
          ?.getBoundingClientRect();
        if (box && shareSeen(box, window.innerHeight) >= NUDGE_TIMING.readAt) {
          window.removeEventListener("scroll", onScroll);
          due = "read";
          fire(due);
        }
        return;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // A page barely taller than the window has no end to read to.
      if (
        max > window.innerHeight / 2 &&
        window.scrollY / max >= NUDGE_TIMING.endAt
      ) {
        window.removeEventListener("scroll", onScroll);
        fire("end");
      }
    };
    // Only time spent looking at the page counts.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") window.clearTimeout(timer);
      else if (due)
        arm(due === "read" ? NUDGE_TIMING.retryMs : NUDGE_TIMING.afterMs, due);
    };
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    function fire(trigger: NudgeTrigger) {
      // Rechecked: another tab, the chat or a dismissal may have changed things.
      const visit = allowed();
      // On phones, lesson and video pages hide the launcher for the whole page.
      if (isOpen() || !visit || launcherHidden()) return stop();
      const wait = nudgeWait(visit);
      if (wait > 0) return arm(wait, trigger);
      if (document.visibilityState !== "visible") return; // onVisibility rearms
      if (isTyping() || covered()) return arm(NUDGE_TIMING.retryMs, trigger);
      stop();
      const nth = recordNudge(pathname);
      setNote({
        line: nudgeLine(pathname, trigger, visit.returning),
        trigger,
        nth,
      });
      capture("feedback_nudged", { trigger, nth });
    }

    onVisibility();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart per page
  }, [pathname]);

  // It leaves on its own; while the pointer or focus is on it, check again later.
  const showing = note !== null;
  useEffect(() => {
    if (!showing) return;
    let timer = 0;
    const check = () => {
      if (noteRef.current?.matches(":hover, :focus-within"))
        timer = window.setTimeout(check, 2_000);
      else setNote(null);
    };
    timer = window.setTimeout(check, NUDGE_TIMING.showMs);
    return () => window.clearTimeout(timer);
  }, [showing]);

  const hide = useCallback(() => setNote(null), []);
  // Which note is showing, for the open and dismiss events.
  const noteNow = useRef(note);
  noteNow.current = note;
  const shown = useCallback(
    () =>
      noteNow.current && {
        trigger: noteNow.current.trigger,
        nth: noteNow.current.nth,
      },
    [],
  );
  return { note, noteRef, hide, shown };
}
