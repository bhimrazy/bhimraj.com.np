/**
 * Draft saving without React or the DOM, so its timing can be tested.
 * IndexedDB writes are async and an unload can cut them off; the mirror is
 * a synchronous copy (sessionStorage in the page) kept until the write lands.
 */

export const SAVE_DELAY_MS = 300;

export type SavedDraft = { code: string; rev: string };

export type DraftMirror = {
  get(): SavedDraft | null;
  set(draft: SavedDraft): void;
  /** Removes the copy if it is still this code. */
  clear(code: string): void;
};

export type RestoredDraft = {
  code: string;
  /** Saved against an older version of the exercise. */
  outdated: boolean;
};

export function createDraftSaver({
  rev,
  save,
  mirror,
  onSaved,
  onError,
  delayMs = SAVE_DELAY_MS,
}: {
  rev: string;
  save: (draft: SavedDraft) => Promise<void>;
  mirror?: DraftMirror;
  onSaved?: (code: string) => void;
  onError?: (error: unknown) => void;
  delayMs?: number;
}) {
  let pending: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(timer);
    if (pending === null) return;
    const code = pending;
    pending = null;
    mirror?.set({ code, rev });
    save({ code, rev }).then(
      () => {
        mirror?.clear(code);
        onSaved?.(code);
      },
      (error) => onError?.(error),
    );
  };

  return {
    /** Call on every edit; saves once typing pauses. */
    changed(code: string) {
      pending = code;
      clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    /** Save now: before a run, on blur, when the page is hidden or left. */
    flush,
    get pending() {
      return pending;
    },
  };
}

/**
 * What to restore on load. A mirrored copy is newer than the stored one
 * (it is cleared once its write lands), so it wins. Nothing to restore
 * when the draft is the starter itself.
 */
export function pickDraft({
  stored,
  mirrored,
  initial,
  rev,
}: {
  stored: SavedDraft | null;
  mirrored: SavedDraft | null;
  initial: string;
  rev: string;
}): RestoredDraft | null {
  const draft = mirrored ?? stored;
  if (!draft || draft.code === initial) return null;
  return { code: draft.code, outdated: draft.rev !== rev };
}
