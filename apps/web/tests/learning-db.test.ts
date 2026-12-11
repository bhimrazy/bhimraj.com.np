import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Db = typeof import("@/components/resources/learning-db");

const COURSE = "learn/rust";
let db: Db;

// A fresh database and a fresh module (its connection is cached) per test.
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  db = await import("@/components/resources/learning-db");
});

/** The v1 schema and records exactly as the first release wrote them. */
const V1_LECTURE = {
  course: "cs336",
  video: "abc",
  positionSec: 120,
  durationSec: 3600,
  done: true,
  updatedAt: "2026-10-01T00:00:00.000Z",
};
const V1_COURSE = {
  course: "cs336",
  lastVideo: "abc",
  startedAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
};

function seedV1(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("bhimraj-learning", 1);
    req.onupgradeneeded = () => {
      const raw = req.result;
      raw
        .createObjectStore("lectures", { keyPath: ["course", "video"] })
        .createIndex("course", "course");
      raw.createObjectStore("courses", { keyPath: "course" });
    };
    req.onsuccess = () => {
      const raw = req.result;
      const tx = raw.transaction(["lectures", "courses"], "readwrite");
      tx.objectStore("lectures").put(V1_LECTURE);
      tx.objectStore("courses").put(V1_COURSE);
      tx.oncomplete = () => {
        raw.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
}

const item = (
  over: Partial<import("@/components/resources/learning-db").ItemProgress> = {},
) => ({
  course: COURSE,
  item: "count-words-total",
  kind: "exercise" as const,
  state: "wrong" as const,
  attempts: 1,
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...over,
});

describe("schema upgrade", () => {
  it("keeps v1 lectures and course state and adds the v2 stores", async () => {
    await seedV1();
    const progress = await db.readCourse("cs336");
    expect(progress.lectures.abc).toEqual(V1_LECTURE);
    expect(progress.state).toEqual(V1_COURSE);

    await db.openLesson(COURSE, "first-run");
    expect(Object.keys(await db.readItems(COURSE))).toEqual([
      db.lessonItemId("first-run"),
    ]);
  });

  it("reports a newer schema as out of date", async () => {
    await new Promise<void>((resolve) => {
      const req = indexedDB.open("bhimraj-learning", 99);
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
    });
    const error = await db.readItems(COURSE).catch((e: unknown) => e);
    expect(db.isOutOfDate(error)).toBe(true);
  });
});

describe("backups", () => {
  it("imports a v1 file, which has no items or drafts", async () => {
    const restored = await db.importBackup({
      format: "bhimraj.com.np/learning",
      version: 1,
      exportedAt: "2026-10-02T00:00:00.000Z",
      lectures: [V1_LECTURE],
      courses: [V1_COURSE],
    });
    expect(restored).toEqual({ lectures: 1, items: 0 });
    expect((await db.readCourse("cs336")).lectures.abc).toEqual(V1_LECTURE);
  });

  it("round-trips a v2 file into an empty browser", async () => {
    await db.saveLecture({
      course: "cs336",
      video: "abc",
      positionSec: 10,
      durationSec: 100,
    });
    await db.setLessonDone(COURSE, "first-run", true);
    await db.saveItem({
      course: COURSE,
      item: "q-mut",
      kind: "quiz",
      state: "correct",
      attempt: true,
      answer: "1",
    });
    await db.saveDraft({
      course: COURSE,
      item: "count-words-total",
      code: "fn main() {}",
      rev: "r1",
    });
    const backup = await db.exportBackup();
    expect(backup.version).toBe(2);

    globalThis.indexedDB = new IDBFactory();
    vi.resetModules();
    const fresh: Db = await import("@/components/resources/learning-db");
    const restored = await fresh.importBackup(
      JSON.parse(JSON.stringify(backup)),
    );
    expect(restored).toEqual({ lectures: 1, items: 2 });
    expect(await fresh.exportBackup()).toEqual({
      ...backup,
      exportedAt: expect.any(String),
    });
  });

  it("drops records with unknown kinds, states or oversized text", async () => {
    const restored = await db.importBackup({
      format: "bhimraj.com.np/learning",
      version: 2,
      lectures: [],
      courses: [],
      items: [
        item({ item: "ok" }),
        { ...item({ item: "bad-kind" }), kind: "essay" },
        { ...item({ item: "bad-state" }), state: "perfect" },
        item({ item: "huge", answer: "x".repeat(64 * 1024 + 1) }),
      ],
      drafts: [{ course: COURSE, item: "d", code: 1, rev: "r", updatedAt: "" }],
    });
    expect(restored.items).toBe(1);
    expect(Object.keys(await db.readItems(COURSE))).toEqual(["ok"]);
    expect(await db.readDraft(COURSE, "d")).toBeNull();
  });

  it("rejects other files and newer versions", async () => {
    await expect(db.importBackup({ hello: 1 })).rejects.toThrow(db.BackupError);
    await expect(
      db.importBackup({
        format: "bhimraj.com.np/learning",
        version: 3,
        lectures: [],
        courses: [],
      }),
    ).rejects.toThrow(/newer version/);
  });
});

describe("merging items", () => {
  it("keeps passed over a later failure, takes max attempts and the newer answer", () => {
    const passed = item({
      state: "passed",
      attempts: 3,
      answer: "old",
      hints: 2,
      updatedAt: "2026-12-01T00:00:00.000Z",
    });
    const laterFail = item({
      state: "wrong",
      attempts: 1,
      answer: "new",
      updatedAt: "2026-12-05T00:00:00.000Z",
    });
    expect(db.mergeItem(passed, laterFail)).toEqual({
      ...laterFail,
      state: "passed",
      attempts: 3,
      answer: "new",
      hints: 2,
    });
    // Order of arguments doesn't matter.
    expect(db.mergeItem(laterFail, passed)).toEqual(
      db.mergeItem(passed, laterFail),
    );
  });

  it("lets a newer pass replace an older failure", () => {
    const merged = db.mergeItem(
      item({ state: "wrong", updatedAt: "2026-12-01T00:00:00.000Z" }),
      item({ state: "passed", updatedAt: "2026-12-02T00:00:00.000Z" }),
    );
    expect(merged.state).toBe("passed");
  });

  it("keeps a lesson done when an older backup says only seen", async () => {
    await db.setLessonDone(COURSE, "first-run", true);
    await db.importBackup({
      format: "bhimraj.com.np/learning",
      version: 2,
      lectures: [],
      courses: [],
      items: [
        {
          course: COURSE,
          item: db.lessonItemId("first-run"),
          kind: "lesson",
          state: "seen",
          attempts: 0,
          updatedAt: "2030-01-01T00:00:00.000Z",
        },
      ],
    });
    const items = await db.readItems(COURSE);
    expect(items[db.lessonItemId("first-run")].state).toBe("done");
  });

  it("saveItem keeps a pass sticky; Undo on a lesson clears done", async () => {
    const base = { course: COURSE, item: "ex", kind: "exercise" } as const;
    await db.saveItem({ ...base, state: "passed", attempt: true });
    const after = await db.saveItem({ ...base, state: "wrong", attempt: true });
    expect(after).toMatchObject({ state: "passed", attempts: 2 });

    await db.setLessonDone(COURSE, "first-run", true);
    await db.setLessonDone(COURSE, "first-run", false);
    const items = await db.readItems(COURSE);
    expect(items[db.lessonItemId("first-run")].state).toBe("seen");
  });

  it("openLesson is true only the first time and never undoes done", async () => {
    expect(await db.openLesson(COURSE, "first-run")).toBe(true);
    await db.setLessonDone(COURSE, "first-run", true);
    expect(await db.openLesson(COURSE, "first-run")).toBe(false);
    const items = await db.readItems(COURSE);
    expect(items[db.lessonItemId("first-run")].state).toBe("done");
  });
});

describe("resetCourse", () => {
  it("clears items and drafts for that course only", async () => {
    await db.openLesson(COURSE, "first-run");
    await db.saveDraft({ course: COURSE, item: "ex", code: "x", rev: "r" });
    await db.openLesson("learn/other", "intro");
    await db.saveLecture({
      course: "cs336",
      video: "abc",
      positionSec: 1,
      durationSec: 10,
    });

    await db.resetCourse(COURSE);
    expect(await db.readItems(COURSE)).toEqual({});
    expect(await db.readDraft(COURSE, "ex")).toBeNull();
    expect(Object.keys(await db.readItems("learn/other"))).toHaveLength(1);
    expect((await db.readCourse("cs336")).lectures.abc).toBeDefined();
  });
});

describe("notifications", () => {
  it("draft writes stay silent; item writes notify", async () => {
    const listener = vi.fn();
    const unsubscribe = db.subscribe(listener);
    await db.saveDraft({ course: COURSE, item: "ex", code: "x", rev: "r" });
    expect(listener).not.toHaveBeenCalled();
    expect((await db.readDraft(COURSE, "ex"))?.code).toBe("x");

    await db.openLesson(COURSE, "first-run");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
