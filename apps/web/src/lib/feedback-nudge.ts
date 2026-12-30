/*
 * The launcher's nudge: a one-line note above it that hides itself. It opens
 * nothing, so it may show on more than one page, but within limits:
 *
 * - a post or lesson: once 40% of it has been on screen, never on time alone;
 * - any other page: after 45 s, or once scrolled to the end (scrolling
 *   counts from 15 s on, for these and posts);
 * - a visit (tab): two notes at most, each on its own page, two minutes
 *   apart; dismissing one or opening the chat ends them for the visit;
 * - across visits: three visits with notes, three days apart, or two weeks
 *   apart once the visitor has dismissed one or opened the chat; never again
 *   after a message was sent.
 */
import { COURSE_PATH, LESSON_PATH } from "@/lib/feedback-topics";
import {
  readMemory,
  type WidgetMemory,
  writeMemory,
} from "@/lib/feedback-widget-storage";

export const NUDGE_TIMING = {
  afterMs: 45_000,
  endAt: 0.85,
  /** Share of a post or lesson. Its end is too late: few reach it in a long one. */
  readAt: 0.4,
  scrollAfterMs: 15_000,
  /** A note that can't show yet (typing, a background tab) tries again. */
  retryMs: 10_000,
  showMs: 8_000,
};

const PER_VISIT = 2;
const VISIT_GAP_MS = 2 * 60 * 1000;
const MAX_VISITS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const VISITS_APART_MS = 3 * DAY_MS;
const REST_MS = 14 * DAY_MS;

/** Whether a new visit may have notes at all. */
export function shouldNudge(mem: WidgetMemory, now = Date.now()): boolean {
  if (mem.status === "submitted" || mem.nudges >= MAX_VISITS) return false;
  const since = now - mem.updatedAt;
  if (mem.status === "new") return mem.nudges === 0 || since >= VISITS_APART_MS;
  return since >= REST_MS;
}

export type Visit = {
  /** Pages that had a note, in order. */
  pages: string[];
  /** When the last note showed. */
  last: number;
  /** The visitor dismissed a note or opened the chat. */
  quiet: boolean;
  /** Came before (a note, an open) on an earlier visit. */
  returning: boolean;
};

/** Whether this page may get a note now or later in the visit. */
export function mayNudge(
  visit: Visit,
  pathname: string,
  mem: WidgetMemory,
  now = Date.now(),
): boolean {
  if (visit.quiet || visit.pages.length >= PER_VISIT) return false;
  if (visit.pages.includes(pathname)) return false;
  if (visit.pages.length === 0) return shouldNudge(mem, now);
  // Later notes: unless the visitor sent, dismissed or opened since, maybe in another tab.
  if (mem.status === "submitted") return false;
  return mem.status === "new" || mem.updatedAt <= visit.last;
}

/** How long until the next note may show. */
export const nudgeWait = (visit: Visit, now = Date.now()): number =>
  visit.pages.length === 0 ? 0 : Math.max(0, visit.last + VISIT_GAP_MS - now);

const VISIT_KEY = "fb_visit";

/** This tab's visit; null when storage is blocked, which keeps it quiet. */
export function readVisit(): Visit | null {
  try {
    const raw = window.sessionStorage.getItem(VISIT_KEY);
    const saved = raw ? (JSON.parse(raw) as Visit) : null;
    if (Array.isArray(saved?.pages)) return saved;
    const visit: Visit = {
      pages: [],
      last: 0,
      quiet: false,
      returning: readMemory().updatedAt > 0,
    };
    window.sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit));
    return visit;
  } catch {
    return null;
  }
}

function writeVisit(patch: Partial<Visit>): void {
  const visit = readVisit();
  if (!visit) return;
  try {
    window.sessionStorage.setItem(
      VISIT_KEY,
      JSON.stringify({ ...visit, ...patch }),
    );
  } catch {
    /* best-effort */
  }
}

/** Counts a note; returns which note of the visit it is. */
export function recordNudge(pathname: string): number {
  const visit = readVisit();
  if (!visit) return 0;
  if (visit.pages.length === 0)
    writeMemory({ nudges: readMemory().nudges + 1 });
  const pages = [...visit.pages, pathname];
  writeVisit({ pages, last: Date.now() });
  return pages.length;
}

/** A dismissal or an open: no more notes this visit, and the long rest starts. */
export function closeNudges(status: "dismissed" | "seen"): void {
  writeVisit({ quiet: true });
  if (readMemory().status !== "submitted") writeMemory({ status });
}

/** `read`: far enough into a post or lesson. */
export type NudgeTrigger = "time" | "end" | "read";

type Lines = Record<Exclude<NudgeTrigger, "read">, string>;

const READING_LINES: [RegExp, string][] = [
  [LESSON_PATH, "Anything unclear so far? Ask me."],
  [/^\/blog\/[^/]+\/?$/, "Questions about this post? Ask me."],
];

const readingLine = (pathname: string) =>
  READING_LINES.find(([path]) => path.test(pathname))?.[1];

/** A post or lesson: its note waits for `readAt`. */
export const isReadingPage = (pathname: string) =>
  readingLine(pathname) !== undefined;

/** How much of an element has been on screen, 0 to 1, from its box in the window. */
export const shareSeen = (
  box: { top: number; height: number },
  windowHeight: number,
): number =>
  box.height > 0
    ? Math.min(1, Math.max(0, (windowHeight - box.top) / box.height))
    : 0;

// First match wins; anything else (home, about, 404) gets HOME.
const PAGE_LINES: [RegExp, Lines][] = [
  [
    COURSE_PATH,
    {
      time: "Not sure this course fits? Ask me.",
      end: "Spot a broken video or link? Tell me.",
    },
  ],
  [
    /^\/blog\/?$/,
    {
      time: "Looking for a post? Ask me.",
      end: "What should I write next? Tell me.",
    },
  ],
  [
    /^\/learn(\/|$)/,
    {
      time: "Questions about the course? Ask me.",
      end: "Thinking of starting? Ask me.",
    },
  ],
  [
    /^\/resources\/?$/,
    {
      time: "Not sure where to start? Ask me.",
      end: "Know a course that belongs here? Tell me.",
    },
  ],
  [
    /^\/(oss|projects|research)(\/|$)/,
    {
      time: "Questions about my work? Ask me.",
      end: "Building something similar? Say hi.",
    },
  ],
];

const HOME: Lines = {
  time: "Hi, I'm Bhimraj. Got a question? Ask me.",
  end: "Thanks for stopping by. Say hi?",
};

/** The note's line for a page and the moment it shows. */
export function nudgeLine(
  pathname: string,
  trigger: NudgeTrigger,
  returning = false,
): string {
  const reading = readingLine(pathname);
  if (reading) return reading;
  const moment = trigger === "end" ? "end" : "time";
  const lines = PAGE_LINES.find(([path]) => path.test(pathname))?.[1];
  if (lines) return lines[moment];
  if (returning && moment === "time") return "Good to see you again. Say hi?";
  return HOME[moment];
}
