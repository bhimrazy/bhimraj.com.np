type WidgetStatus = "new" | "seen" | "dismissed" | "submitted";

export type WidgetMemory = {
  status: WidgetStatus;
  /** Nudges shown so far, across visits. */
  nudges: number;
  updatedAt: number;
};

const KEY = "fb_widget_v1";
const DRAFT_KEY = "fb_widget_draft";
const SESSION_KEY = "fb_nudged";
const MAX_NUDGES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 14 * DAY_MS;
const NUDGE_GAP_MS = 3 * DAY_MS;

const DEFAULT: WidgetMemory = { status: "new", nudges: 0, updatedAt: 0 };

export function readMemory(): WidgetMemory {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<WidgetMemory>;
    return {
      status: parsed.status ?? "new",
      // Auto-opens, from before the nudge, count toward the same cap.
      nudges:
        parsed.nudges ?? (parsed as { autoOpens?: number }).autoOpens ?? 0,
      updatedAt: parsed.updatedAt ?? 0,
    };
  } catch {
    return DEFAULT;
  }
}

export function writeMemory(patch: Partial<WidgetMemory>): WidgetMemory {
  const next: WidgetMemory = {
    ...readMemory(),
    ...patch,
    updatedAt: Date.now(),
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable (private mode / quota) — degrade gracefully */
  }
  return next;
}

/**
 * Whether the launcher may nudge on this visit: never after a message was
 * sent, at most three times in all and three days apart, and not for two
 * weeks after the visitor opened the chat or dismissed a nudge.
 */
export function shouldNudge(mem: WidgetMemory, now = Date.now()): boolean {
  if (mem.status === "submitted") return false;
  if (mem.nudges >= MAX_NUDGES) return false;
  const since = now - mem.updatedAt;
  if (mem.status === "new") return mem.nudges === 0 || since >= NUDGE_GAP_MS;
  return since >= COOLDOWN_MS;
}

/** One nudge per visit (tab session), whatever the page. */
export function nudgedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return true; // storage blocked: stay quiet rather than nudge every page
  }
}

export function markNudged(): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* best-effort */
  }
}

export function readDraft(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(value: string): void {
  try {
    if (value) window.localStorage.setItem(DRAFT_KEY, value);
    else window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable — draft persistence is best-effort */
  }
}
