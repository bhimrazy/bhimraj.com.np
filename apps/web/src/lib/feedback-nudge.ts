/*
 * The launcher's nudge: a one-line note above it that hides itself. It opens
 * nothing, so it may show on more than one page, but within limits:
 *
 * - a page: after 30 s, or once read to the end (and 15 s have passed);
 * - a visit (tab): three notes at most, each on its own page, two minutes
 *   apart; dismissing one or opening the chat ends them for the visit;
 * - across visits: three visits with notes, three days apart; two weeks off
 *   after a dismissal or an open; never again after a message was sent.
 */
import { COURSE_PATH, LESSON_PATH } from "@/lib/feedback-topics";
import {
  readMemory,
  type WidgetMemory,
  writeMemory,
} from "@/lib/feedback-widget-storage";

export const NUDGE_TIMING = {
  afterMs: 30_000,
  endAt: 0.85,
  endAfterMs: 15_000,
  /** A note that can't show yet (typing, a background tab) tries again. */
  retryMs: 10_000,
  showMs: 8_000,
};

const PER_VISIT = 3;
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
  // The visit's first note decides for the visit.
  if (visit.pages.length > 0) return mem.status !== "submitted";
  return shouldNudge(mem, now);
}

/** How long until the next note may show. */
export const nudgeWait = (visit: Visit, now = Date.now()): number =>
  visit.pages.length === 0 ? 0 : Math.max(0, visit.last + VISIT_GAP_MS - now);

const VISIT_KEY = "fb_visit";

/** This tab's visit; null when storage is blocked, which keeps it quiet. */
export function readVisit(): Visit | null {
  try {
    const raw = window.sessionStorage.getItem(VISIT_KEY);
    if (raw) return JSON.parse(raw) as Visit;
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

/** No more notes this visit. */
export const quietVisit = () => writeVisit({ quiet: true });

export type NudgeTrigger = "time" | "end";

type Lines = Record<NudgeTrigger, string>;

// First match wins; anything else (home, about, 404) gets HOME.
const PAGE_LINES: [RegExp, Lines][] = [
  [
    LESSON_PATH,
    {
      time: "Stuck on this lesson? Ask me.",
      end: "How did this lesson go? Tell me.",
    },
  ],
  [
    COURSE_PATH,
    {
      time: "Something broken or missing? Tell me.",
      end: "Taking this course? Tell me how it goes.",
    },
  ],
  [
    /^\/blog\/[^/]+\/?$/,
    {
      time: "Questions about this post? Ask me.",
      end: "Thanks for reading. What did you think?",
    },
  ],
  [
    /^\/blog\/?$/,
    {
      time: "Looking for a post? Ask me.",
      end: "Want a post on something? Tell me.",
    },
  ],
  [
    /^\/learn(\/|$)/,
    {
      time: "Questions about the course? Ask me.",
      end: "Thinking of starting? Ask me anything.",
    },
  ],
  [
    /^\/resources\/?$/,
    {
      time: "Looking for something? Ask me.",
      end: "Know a course that belongs here? Tell me.",
    },
  ],
  [
    /^\/(oss|projects|research)(\/|$)/,
    {
      time: "Questions about my work? Ask me.",
      end: "Thoughts on any of this? Say hi.",
    },
  ],
];

const HOME: Lines = {
  time: "Hi, I'm Bhimraj. Questions or ideas? Ask me.",
  end: "Thanks for stopping by. Say hi?",
};

/** The note's line for a page and the moment it shows. */
export function nudgeLine(
  pathname: string,
  trigger: NudgeTrigger,
  returning = false,
): string {
  const lines = PAGE_LINES.find(([path]) => path.test(pathname))?.[1];
  if (lines) return lines[trigger];
  if (returning && trigger === "time")
    return "Welcome back. Anything I can help with?";
  return HOME[trigger];
}
