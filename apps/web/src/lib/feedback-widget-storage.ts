type WidgetStatus = "new" | "seen" | "dismissed" | "submitted";

export type WidgetMemory = {
  status: WidgetStatus;
  /** Visits that had a nudge. */
  nudges: number;
  updatedAt: number;
};

const KEY = "fb_widget_v1";
const DRAFT_KEY = "fb_widget_draft";
const DEFAULT: WidgetMemory = { status: "new", nudges: 0, updatedAt: 0 };

export function readMemory(): WidgetMemory {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<WidgetMemory>;
    return {
      status: parsed.status ?? "new",
      // Auto-opens, from before the nudge, count as visits with one.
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
