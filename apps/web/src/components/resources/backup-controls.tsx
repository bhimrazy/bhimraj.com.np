"use client";

import { useRef } from "react";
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
  className,
}: {
  course: string;
  disabled: boolean;
  onMessage: (message: string) => void;
  className?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const link = cn(
    "rounded-sm underline-offset-4 transition-colors hover:text-site-text hover:underline disabled:opacity-50",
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
    if (!window.confirm("Clear your progress for this course?")) return;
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
        "mt-6 border-site-border/60 border-t pt-4 text-site-text-tertiary text-xs dark:border-white/5",
        className,
      )}
    >
      <p>
        Your progress is saved in this browser only. Back it up to keep it or
        move it to another device.
      </p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono">
        <button
          type="button"
          disabled={disabled}
          onClick={backup}
          className={link}
        >
          Back up
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => fileRef.current?.click()}
          className={link}
        >
          Restore
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={reset}
          className={link}
        >
          Reset this course
        </button>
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
