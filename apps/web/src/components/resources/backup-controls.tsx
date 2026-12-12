"use client";

import { useEffect, useId, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import {
  BackupError,
  exportBackup,
  importBackup,
  problemMessage,
  resetCourse,
  storageProblem,
} from "./learning-db";

/** The stale-page and blocked messages win over a generic failure. */
const failure = (error: unknown, fallback: string) =>
  problemMessage(storageProblem(error), fallback);

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** What a restore changed, in words. */
function restoredMessage(restored: {
  lectures: number;
  items: number;
}): string {
  const parts = [
    restored.lectures > 0 && plural(restored.lectures, "lecture", "lectures"),
    restored.items > 0 &&
      plural(restored.items, "lesson or answer", "lessons and answers"),
  ].filter(Boolean);
  return parts.length === 0
    ? "Nothing to restore: this browser already has everything in that file."
    : `Restored ${parts.join(", ")}.`;
}

/**
 * Back up, restore and reset links. The backup covers every course on the
 * site; reset clears only `course`. Results go to `onMessage` so the caller
 * can show them in its own live region.
 */
export function BackupControls({
  course,
  disabled,
  onMessage,
  buttons = false,
  className,
}: {
  course: string;
  disabled: boolean;
  onMessage: (message: string) => void;
  /** Back up and Restore as outline buttons (a page section, not a footer line). */
  buttons?: boolean;
  className?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const questionId = useId();
  // null: no question asked yet, so there is nothing to move focus to.
  const [confirming, setConfirming] = useState<boolean | null>(null);
  useEffect(() => {
    // Cancel is the safe default; Enter or Space on it can't clear anything.
    if (confirming) cancelRef.current?.focus();
    else if (confirming === false) resetRef.current?.focus();
  }, [confirming]);
  useEffect(() => {
    if (!confirming) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirming(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirming]);
  const link = cn(
    // The pseudo-element gives each small text button a 40px tap area.
    "relative rounded-sm underline-offset-4 transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 hover:text-site-text hover:underline disabled:opacity-50",
    focusRing,
  );

  const button = cn(
    "inline-flex h-11 items-center rounded-lg border border-site-border px-4 text-sm font-medium text-site-text transition-colors hover:border-site-border-hover hover:bg-site-bg-secondary disabled:opacity-50 dark:border-white/10 md:pointer-fine:h-9",
    focusRing,
  );

  const backup = async () => {
    try {
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `learning-progress-${data.exportedAt.slice(0, 10)}.json`;
      a.click();
      // Revoked later: revoking at once can cancel the download.
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      capture("progress_exported", {
        lectures: data.lectures.length,
        items: data.items.length,
      });
      onMessage("Backup downloaded. It covers every course on this site.");
    } catch (error) {
      onMessage(failure(error, "Couldn't create the backup."));
    }
  };

  const restore = async (file: File) => {
    try {
      const restored = await importBackup(JSON.parse(await file.text()));
      capture("progress_imported", restored);
      onMessage(restoredMessage(restored));
    } catch (error) {
      onMessage(
        error instanceof BackupError
          ? error.message
          : failure(error, "Couldn't read that file."),
      );
    }
  };

  const reset = async () => {
    setConfirming(false);
    try {
      await resetCourse(course);
      capture("progress_reset", { course });
      onMessage("Progress for this course cleared.");
    } catch (error) {
      onMessage(failure(error, "Couldn't clear progress."));
    }
  };

  return (
    <div
      className={cn(
        "mt-6 border-t border-site-border/60 pt-4 text-xs text-site-text-tertiary dark:border-white/5",
        className,
      )}
    >
      <p>
        Your progress is saved in this browser only. Back it up to keep it or
        move it to another device.
      </p>
      <div
        className={cn(
          "mt-2 flex flex-wrap",
          buttons ? "mt-4 items-center gap-2" : "gap-x-4 gap-y-1 font-mono",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={backup}
          className={buttons ? button : link}
        >
          Back up
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => fileRef.current?.click()}
          className={buttons ? button : link}
        >
          Restore
        </button>
        {confirming ? (
          <span
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-1",
              // A row of its own under the buttons, so it doesn't wrap mid-question.
              buttons && "mt-2 basis-full gap-y-2",
            )}
          >
            <span
              id={questionId}
              className={cn(buttons && "basis-full text-site-text")}
            >
              Clear your progress for this course?
            </span>
            <button
              type="button"
              aria-describedby={questionId}
              disabled={disabled}
              onClick={reset}
              className={
                buttons ? button : cn(link, "text-site-text underline")
              }
            >
              Clear progress
            </button>
            <button
              ref={cancelRef}
              type="button"
              onClick={() => setConfirming(false)}
              className={cn(
                link,
                buttons && "min-h-11 md:pointer-fine:min-h-9",
              )}
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            ref={resetRef}
            type="button"
            disabled={disabled}
            onClick={() => setConfirming(true)}
            className={cn(
              link,
              buttons && "ml-2 min-h-11 underline md:pointer-fine:min-h-9",
            )}
          >
            Reset this course
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restore(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
