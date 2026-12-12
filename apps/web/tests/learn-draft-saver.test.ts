import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDraftSaver,
  type DraftMirror,
  pickDraft,
  SAVE_DELAY_MS,
  type SavedDraft,
} from "@/components/learn/draft-saver";

function memoryMirror(): DraftMirror & { value: SavedDraft | null } {
  const m = {
    value: null as SavedDraft | null,
    get: () => m.value,
    set: (d: SavedDraft) => {
      m.value = d;
    },
    clear: (code: string) => {
      if (m.value?.code === code) m.value = null;
    },
  };
  return m;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("createDraftSaver", () => {
  it("saves the last edit once typing pauses", async () => {
    const save = vi.fn(async (_: SavedDraft) => {});
    const saver = createDraftSaver({ rev: "r1", save });
    saver.changed("a");
    saver.changed("ab");
    vi.advanceTimersByTime(SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(save).toHaveBeenCalledExactlyOnceWith({ code: "ab", rev: "r1" });
  });

  it("flush saves at once, and only once", () => {
    const save = vi.fn(async (_: SavedDraft) => {});
    const saver = createDraftSaver({ rev: "r1", save });
    saver.changed("a");
    saver.flush();
    saver.flush();
    vi.runAllTimers();
    expect(save).toHaveBeenCalledTimes(1);
    expect(saver.pending).toBeNull();
  });

  it("keeps a mirror until the write lands, for a reload that cuts it off", async () => {
    const mirror = memoryMirror();
    let finish = () => {};
    const save = () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      });
    const onSaved = vi.fn();
    const saver = createDraftSaver({ rev: "r1", save, mirror, onSaved });
    saver.changed("typed just before reload");
    saver.flush();
    // The page could unload here: the copy is already there.
    expect(mirror.value).toEqual({
      code: "typed just before reload",
      rev: "r1",
    });
    finish();
    await vi.runAllTimersAsync();
    expect(mirror.value).toBeNull();
    expect(onSaved).toHaveBeenCalledWith("typed just before reload");
  });

  it("a failed write keeps the mirror and reports", async () => {
    const mirror = memoryMirror();
    const onError = vi.fn();
    const saver = createDraftSaver({
      rev: "r1",
      save: () => Promise.reject(new Error("blocked")),
      mirror,
      onError,
    });
    saver.changed("x");
    saver.flush();
    await vi.runAllTimersAsync();
    expect(onError).toHaveBeenCalled();
    expect(mirror.value?.code).toBe("x");
  });
});

describe("pickDraft", () => {
  const stored = { code: "stored", rev: "r1" };

  it("prefers the mirrored copy, which is newer", () => {
    expect(
      pickDraft({
        stored,
        mirrored: { code: "newer", rev: "r1" },
        initial: "s",
        rev: "r1",
      }),
    ).toEqual({ code: "newer", outdated: false });
  });

  it("marks a draft from another version of the exercise", () => {
    expect(
      pickDraft({ stored, mirrored: null, initial: "s", rev: "r2" }),
    ).toEqual({
      code: "stored",
      outdated: true,
    });
  });

  it("restores nothing for the starter itself or no draft", () => {
    expect(
      pickDraft({ stored, mirrored: null, initial: "stored", rev: "r1" }),
    ).toBeNull();
    expect(
      pickDraft({ stored: null, mirrored: null, initial: "s", rev: "r1" }),
    ).toBeNull();
  });
});
