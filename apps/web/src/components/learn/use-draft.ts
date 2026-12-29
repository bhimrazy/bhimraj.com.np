"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readDraft, saveDraft } from "@/components/resources/learning-db";
import {
  createDraftSaver,
  type DraftMirror,
  pickDraft,
  type RestoredDraft,
} from "./draft-saver";

export type { RestoredDraft } from "./draft-saver";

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

/** A synchronous copy that survives a reload cutting off the IndexedDB write. */
function sessionMirror(key: string): DraftMirror {
  const read = () => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as { code: string; rev: string }) : null;
    } catch {
      return null;
    }
  };
  return {
    get: read,
    set(draft) {
      try {
        sessionStorage.setItem(key, JSON.stringify(draft));
      } catch {
        // Full or blocked: the IndexedDB write still runs.
      }
    },
    clear(code) {
      try {
        if (read()?.code === code) sessionStorage.removeItem(key);
      } catch {
        // Blocked: there was no copy to clear.
      }
    },
  };
}

const CHANNEL = "learn-drafts";
type DraftMessage = { course: string; item: string; tab: string; code: string };

/**
 * Reads the saved draft once, then saves edits shortly after typing stops,
 * on `flush()` (blur, before a run) and when the page is hidden. Saving
 * never notifies other components; other tabs on the same exercise hear of
 * it, so `elsewhere` can say that the last tab to save wins.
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
  const [elsewhere, setElsewhere] = useState(false);
  const edited = useRef(false);
  const latest = useRef(initial);
  const restore = useRef(onRestore);
  restore.current = onRestore;
  const failed = useRef(onError);
  failed.current = onError;
  const saver = useRef<ReturnType<typeof createDraftSaver> | null>(null);

  useEffect(() => {
    if (!item) return;
    const mirror = sessionMirror(`draft:${course}:${item}`);
    const tab = Math.random().toString(36).slice(2);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CHANNEL);
    } catch {
      // Without it, only the warning about other tabs is missing.
    }
    channel?.addEventListener("message", (e: MessageEvent<DraftMessage>) => {
      const m = e.data;
      if (m.course !== course || m.item !== item || m.tab === tab) return;
      if (m.code !== latest.current) setElsewhere(true);
    });
    const current = createDraftSaver({
      rev,
      mirror,
      save: (draft) => saveDraft({ course, item, ...draft }),
      onSaved: (code) =>
        channel?.postMessage({
          course,
          item,
          tab,
          code,
        } satisfies DraftMessage),
      onError: (error) => failed.current?.(error),
    });
    saver.current = current;

    let live = true;
    const mirrored = mirror.get();
    readDraft(course, item)
      .catch(() => null)
      .then((stored) => {
        // An edit made before the read finished wins over the stored copy.
        if (!live || edited.current) return;
        const found = pickDraft({ stored, mirrored, initial, rev });
        // A copy whose write was cut off: store it properly now.
        if (mirrored) {
          current.changed(mirrored.code);
          current.flush();
        }
        if (!found) return;
        latest.current = found.code;
        setRestored(found);
        restore.current(found);
      });

    const hidden = () => {
      if (document.visibilityState === "hidden") current.flush();
    };
    window.addEventListener("pagehide", current.flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      live = false;
      window.removeEventListener("pagehide", current.flush);
      document.removeEventListener("visibilitychange", hidden);
      current.flush();
      channel?.close();
      if (saver.current === current) saver.current = null;
    };
  }, [course, item, rev, initial]);

  /** Call on every edit. */
  const changed = useCallback((code: string) => {
    edited.current = true;
    latest.current = code;
    saver.current?.changed(code);
  }, []);

  const flush = useCallback(() => saver.current?.flush(), []);

  /** "Keep my code": the draft now belongs to this version. */
  const accept = useCallback((code: string) => {
    setRestored((r) => (r ? { ...r, outdated: false } : r));
    saver.current?.changed(code);
    saver.current?.flush();
  }, []);

  /** The code another tab saved last, or null. */
  const readElsewhere = useCallback(async () => {
    setElsewhere(false);
    if (!item) return null;
    const draft = await readDraft(course, item).catch(() => null);
    return draft?.code ?? null;
  }, [course, item]);

  /** Keep this tab's code: save it again so it is the last write. */
  const keepMine = useCallback(() => {
    setElsewhere(false);
    saver.current?.changed(latest.current);
    saver.current?.flush();
  }, []);

  return {
    restored,
    elsewhere,
    changed,
    flush,
    accept,
    readElsewhere,
    keepMine,
    dismiss: () => setRestored(null),
  };
}
