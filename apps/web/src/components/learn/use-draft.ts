"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readDraft, saveDraft } from "@/components/resources/learning-db";

const SAVE_DELAY_MS = 800;

/**
 * Identifies the exercise a draft was typed against: a change to the starter
 * or the tests gives a new rev, so an old draft is offered, not trusted.
 * FNV-1a, 32 bits; collisions only cost a missed notice.
 */
export function draftRev(starter: string, tests = ""): string {
  let hash = 0x811c9dc5;
  for (const ch of `${starter}\u0000${tests}`) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export type RestoredDraft = {
  code: string;
  /** Saved against an older version of the exercise. */
  outdated: boolean;
};

/**
 * Reads the saved draft once, then saves edits a moment after typing stops
 * (and when the page is hidden). Saving never notifies other components.
 */
export function useDraft({
  course,
  item,
  rev,
  initial,
  onRestore,
  onError,
}: {
  course: string;
  /** No id, no draft: the block isn't stored. */
  item: string | undefined;
  rev: string;
  initial: string;
  onRestore: (draft: RestoredDraft) => void;
  /** A failed save, for the page to say why. */
  onError?: (error: unknown) => void;
}) {
  const [restored, setRestored] = useState<RestoredDraft | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number>(undefined);
  const edited = useRef(false);
  const restore = useRef(onRestore);
  restore.current = onRestore;
  const failed = useRef(onError);
  failed.current = onError;

  useEffect(() => {
    if (!item) return;
    let live = true;
    readDraft(course, item)
      .then((draft) => {
        // An edit made before the read finished wins over the stored copy.
        if (!live || !draft || edited.current || draft.code === initial) return;
        const found = { code: draft.code, outdated: draft.rev !== rev };
        setRestored(found);
        restore.current(found);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [course, item, rev, initial]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (!item || pending.current === null) return;
    const code = pending.current;
    pending.current = null;
    saveDraft({ course, item, code, rev }).catch((error) =>
      failed.current?.(error),
    );
  }, [course, item, rev]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  /** Call on every edit. */
  const changed = useCallback(
    (code: string) => {
      if (!item) return;
      edited.current = true;
      pending.current = code;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
    },
    [item, flush],
  );

  /** "Keep my code": the draft now belongs to this version. */
  const accept = useCallback(
    (code: string) => {
      setRestored((r) => (r ? { ...r, outdated: false } : r));
      pending.current = code;
      flush();
    },
    [flush],
  );

  return { restored, changed, accept, dismiss: () => setRestored(null) };
}
