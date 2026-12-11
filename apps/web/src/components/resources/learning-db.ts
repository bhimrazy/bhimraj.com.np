/**
 * A visitor's course progress, kept in their own browser (IndexedDB). Nothing
 * leaves the device: there are no accounts, so "Back up" exports a JSON file
 * and "Restore" reads one back.
 *
 * Bump SCHEMA_VERSION and add an `oldVersion < N` block to the upgrade when
 * the stored shape changes; each version only adds to the last, so old data
 * stays readable. Never lower it, not even in a rollback: every visitor who
 * already opened the higher version would get a VersionError and stop saving.
 *
 * Two kinds of course share the database. Resource course pages store
 * `lectures` under the resource slug. The site's own courses store `items`
 * (lessons, exercises, answers) and `drafts` (code being typed) under a
 * prefixed id such as "learn/rust", so the two never collide.
 */

const DB_NAME = "bhimraj-learning";
const SCHEMA_VERSION = 2;
/** The backup file's own version; it moves independently of the schema. */
const BACKUP_VERSION = 2;
const LECTURES = "lectures";
const COURSES = "courses";
const ITEMS = "items";
const DRAFTS = "drafts";
const CHANNEL = "bhimraj-learning";
/** Longest code or answer kept, so a hand-edited backup can't fill the quota. */
const MAX_TEXT = 64 * 1024;

type LectureProgress = {
  course: string;
  video: string;
  /** Last playback position. */
  positionSec: number;
  durationSec: number;
  done: boolean;
  updatedAt: string;
};

type CourseState = {
  course: string;
  /** The lecture last played, offered under "Continue". */
  lastVideo: string | null;
  startedAt: string;
  updatedAt: string;
};

export type CourseProgress = {
  lectures: Record<string, LectureProgress>;
  state: CourseState | null;
};

const ITEM_KINDS = [
  "quiz",
  "predict",
  "exercise",
  "explain",
  "lesson",
] as const;
const ITEM_STATES = [
  "seen",
  "answered",
  "correct",
  "wrong",
  "passed",
  "done",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export type ItemState = (typeof ITEM_STATES)[number];

/** Once reached, these states survive later attempts and older backups. */
const STICKY: ReadonlySet<ItemState> = new Set(["passed", "done"]);

/** One lesson, exercise or question in one of the site's own courses. */
export type ItemProgress = {
  course: string;
  item: string;
  kind: ItemKind;
  state: ItemState;
  attempts: number;
  /** The learner's last answer or choice; never sent anywhere. */
  answer?: string;
  /** Hint rungs opened. */
  hints?: number;
  /** Whether the solution was shown. */
  revealed?: boolean;
  updatedAt: string;
};

/** Code typed into an exercise; `rev` identifies the starter it was typed on. */
export type Draft = {
  course: string;
  item: string;
  code: string;
  rev: string;
  updatedAt: string;
};

/** Shown when another tab has upgraded the database past this page's code. */
export const OUT_OF_DATE_MESSAGE =
  "This page is out of date, reload to keep saving.";

export function isOutOfDate(error: unknown): boolean {
  return (error as { name?: unknown } | null)?.name === "VersionError";
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    // An open can wait forever behind another tab's pending upgrade or
    // delete; give up so the page falls back to "can't save". If it succeeds
    // later, the connection still closes for the next upgrade (onversionchange).
    const timeout = setTimeout(() => {
      dbPromise = null;
      reject(new Error("IndexedDB open timed out"));
    }, 5000);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      if (event.oldVersion < 1) {
        db.createObjectStore(LECTURES, {
          keyPath: ["course", "video"],
        }).createIndex("course", "course");
        db.createObjectStore(COURSES, { keyPath: "course" });
      }
      // Additive only: v1 stores and their records are left untouched.
      if (event.oldVersion < 2) {
        db.createObjectStore(ITEMS, {
          keyPath: ["course", "item"],
        }).createIndex("course", "course");
        db.createObjectStore(DRAFTS, {
          keyPath: ["course", "item"],
        }).createIndex("course", "course");
      }
    };
    req.onsuccess = () => {
      clearTimeout(timeout);
      const db = req.result;
      // Another tab is upgrading the schema: let it.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      clearTimeout(timeout);
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Change notifications: this tab's listeners, plus other open tabs.
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function notify() {
  for (const listener of listeners) listener();
  channel?.postMessage("changed");
}

export function subscribe(listener: () => void): () => void {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => {
      for (const l of listeners) l();
    };
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      channel?.close();
      channel = null;
    }
  };
}

export async function readCourse(course: string): Promise<CourseProgress> {
  const db = await openDb();
  const tx = db.transaction([LECTURES, COURSES], "readonly");
  const [rows, state] = await Promise.all([
    done<LectureProgress[]>(
      tx.objectStore(LECTURES).index("course").getAll(course),
    ),
    done<CourseState | undefined>(tx.objectStore(COURSES).get(course)),
  ]);
  return {
    lectures: Object.fromEntries(rows.map((row) => [row.video, row])),
    state: state ?? null,
  };
}

/**
 * Records a lecture's position, and its `done` flag when given. Returns true
 * when this is the first thing saved for the course.
 */
export async function saveLecture(input: {
  course: string;
  video: string;
  positionSec: number;
  durationSec: number;
  done?: boolean;
  /** False for a checkbox tick: it shouldn't move "Continue". */
  played?: boolean;
}): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction([LECTURES, COURSES], "readwrite");
  const lectures = tx.objectStore(LECTURES);
  const courses = tx.objectStore(COURSES);
  const now = new Date().toISOString();

  const [prev, state] = await Promise.all([
    done<LectureProgress | undefined>(
      lectures.get([input.course, input.video]),
    ),
    done<CourseState | undefined>(courses.get(input.course)),
  ]);
  lectures.put({
    course: input.course,
    video: input.video,
    // A tick keeps the stored position; React state may be behind it.
    positionSec:
      input.played === false && prev
        ? prev.positionSec
        : Math.max(0, Math.floor(input.positionSec)),
    durationSec: Math.floor(input.durationSec),
    // Once watched, a lecture stays watched until unticked.
    done: input.done ?? prev?.done ?? false,
    updatedAt: now,
  } satisfies LectureProgress);
  courses.put({
    course: input.course,
    lastVideo:
      input.played === false ? (state?.lastVideo ?? null) : input.video,
    startedAt: state?.startedAt ?? now,
    updatedAt: now,
  } satisfies CourseState);

  await committed(tx);
  notify();
  return !state;
}

/** Every item stored for one of the site's own courses, by item id. */
export async function readItems(
  course: string,
): Promise<Record<string, ItemProgress>> {
  const db = await openDb();
  const rows = await done<ItemProgress[]>(
    db
      .transaction(ITEMS, "readonly")
      .objectStore(ITEMS)
      .index("course")
      .getAll(course),
  );
  return Object.fromEntries(rows.map((row) => [row.item, row]));
}

/**
 * Combines two records of the same item. Sticky states win over later
 * attempts, attempts never go down, and the newer record's answer wins.
 */
export function mergeItem(a: ItemProgress, b: ItemProgress): ItemProgress {
  const [older, newer] = a.updatedAt <= b.updatedAt ? [a, b] : [b, a];
  const state =
    STICKY.has(newer.state) || !STICKY.has(older.state)
      ? newer.state
      : older.state;
  const hints = Math.max(older.hints ?? 0, newer.hints ?? 0);
  const answer = newer.answer ?? older.answer;
  return {
    course: newer.course,
    item: newer.item,
    kind: newer.kind,
    state,
    attempts: Math.max(older.attempts, newer.attempts),
    ...(answer !== undefined && { answer }),
    ...(hints > 0 && { hints }),
    ...((older.revealed || newer.revealed) && { revealed: true }),
    updatedAt: newer.updatedAt,
  };
}

/** Reads, changes and writes one item in a single transaction, then notifies. */
async function updateItem(
  course: string,
  item: string,
  change: (prev: ItemProgress | undefined, now: string) => ItemProgress,
): Promise<{ prev: ItemProgress | undefined; saved: ItemProgress }> {
  const db = await openDb();
  const tx = db.transaction(ITEMS, "readwrite");
  const store = tx.objectStore(ITEMS);
  const prev = await done<ItemProgress | undefined>(store.get([course, item]));
  const saved = change(prev, new Date().toISOString());
  store.put(saved);
  await committed(tx);
  notify();
  return { prev, saved };
}

/**
 * Records an answer, a check or a hint for an exercise or question.
 * `attempt` counts one more try. Passed and done stay put once reached.
 */
export async function saveItem(input: {
  course: string;
  item: string;
  kind: ItemKind;
  state: ItemState;
  attempt?: boolean;
  answer?: string;
  hints?: number;
  revealed?: boolean;
}): Promise<ItemProgress> {
  const { saved } = await updateItem(input.course, input.item, (prev, now) => {
    const next: ItemProgress = {
      course: input.course,
      item: input.item,
      kind: input.kind,
      state: input.state,
      attempts: (prev?.attempts ?? 0) + (input.attempt ? 1 : 0),
      ...(input.answer !== undefined && {
        answer: input.answer.slice(0, MAX_TEXT),
      }),
      ...(input.hints !== undefined && { hints: input.hints }),
      ...(input.revealed !== undefined && { revealed: input.revealed }),
      updatedAt: now,
    };
    return prev ? mergeItem(prev, next) : next;
  });
  return saved;
}

/** The item id a lesson's own record is stored under. */
export const lessonItemId = (lesson: string) => `lesson:${lesson}`;

/**
 * Records that a lesson was opened; its time picks the "Continue" target.
 * Returns true the first time.
 */
export async function openLesson(
  course: string,
  lesson: string,
): Promise<boolean> {
  const { prev } = await updateItem(course, lessonItemId(lesson), (p, now) => ({
    course,
    item: lessonItemId(lesson),
    kind: "lesson",
    state: "seen",
    attempts: 0,
    ...p,
    updatedAt: now,
  }));
  return !prev;
}

/** "Mark as done" and its Undo; the only write that can clear a sticky state. */
export async function setLessonDone(
  course: string,
  lesson: string,
  isDone: boolean,
): Promise<void> {
  await updateItem(course, lessonItemId(lesson), (p, now) => ({
    course,
    item: lessonItemId(lesson),
    kind: "lesson",
    attempts: 0,
    ...p,
    state: isDone ? "done" : "seen",
    updatedAt: now,
  }));
}

export async function readDraft(
  course: string,
  item: string,
): Promise<Draft | null> {
  const db = await openDb();
  const row = await done<Draft | undefined>(
    db.transaction(DRAFTS, "readonly").objectStore(DRAFTS).get([course, item]),
  );
  return row ?? null;
}

/**
 * Saves code as it's typed. Deliberately silent: listeners re-read the whole
 * course, and nothing on the page shows drafts besides the editor itself.
 */
export async function saveDraft(input: {
  course: string;
  item: string;
  code: string;
  rev: string;
}): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DRAFTS, "readwrite");
  tx.objectStore(DRAFTS).put({
    course: input.course,
    item: input.item,
    code: input.code.slice(0, MAX_TEXT),
    rev: input.rev,
    updatedAt: new Date().toISOString(),
  } satisfies Draft);
  await committed(tx);
}

/** Clears everything stored for one course: lectures, items and drafts. */
export async function resetCourse(course: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([LECTURES, COURSES, ITEMS, DRAFTS], "readwrite");
  for (const name of [LECTURES, ITEMS, DRAFTS]) {
    const store = tx.objectStore(name);
    const keys = await done(store.index("course").getAllKeys(course));
    for (const key of keys) store.delete(key);
  }
  tx.objectStore(COURSES).delete(course);
  await committed(tx);
  notify();
}

const BACKUP_FORMAT = "bhimraj.com.np/learning";

/** A file that can't be restored; its message is shown to the visitor. */
export class BackupError extends Error {}

export type Backup = {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  lectures: LectureProgress[];
  courses: CourseState[];
  /** Added in backup version 2; absent from version 1 files. */
  items: ItemProgress[];
  drafts: Draft[];
};

export async function exportBackup(): Promise<Backup> {
  const db = await openDb();
  const tx = db.transaction([LECTURES, COURSES, ITEMS, DRAFTS], "readonly");
  const [lectures, courses, items, drafts] = await Promise.all([
    done<LectureProgress[]>(tx.objectStore(LECTURES).getAll()),
    done<CourseState[]>(tx.objectStore(COURSES).getAll()),
    done<ItemProgress[]>(tx.objectStore(ITEMS).getAll()),
    done<Draft[]>(tx.objectStore(DRAFTS).getAll()),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    lectures,
    courses,
    items,
    drafts,
  };
}

const isString = (v: unknown): v is string =>
  typeof v === "string" && v.length <= MAX_TEXT;
const isNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const isCount = (v: unknown): v is number => isNumber(v) && Number.isInteger(v);
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): v is T =>
    values.includes(v as T);
const isKind = oneOf(ITEM_KINDS);
const isState = oneOf(ITEM_STATES);

function isLecture(v: unknown): v is LectureProgress {
  return (
    isObject(v) &&
    isString(v.course) &&
    isString(v.video) &&
    isNumber(v.positionSec) &&
    isNumber(v.durationSec) &&
    typeof v.done === "boolean" &&
    isString(v.updatedAt)
  );
}

function isCourse(v: unknown): v is CourseState {
  return (
    isObject(v) &&
    isString(v.course) &&
    (v.lastVideo === null || isString(v.lastVideo)) &&
    isString(v.startedAt) &&
    isString(v.updatedAt)
  );
}

function isItem(v: unknown): v is ItemProgress {
  return (
    isObject(v) &&
    isString(v.course) &&
    isString(v.item) &&
    isKind(v.kind) &&
    isState(v.state) &&
    isCount(v.attempts) &&
    (v.answer === undefined || isString(v.answer)) &&
    (v.hints === undefined || isCount(v.hints)) &&
    (v.revealed === undefined || typeof v.revealed === "boolean") &&
    isString(v.updatedAt)
  );
}

function isDraft(v: unknown): v is Draft {
  return (
    isObject(v) &&
    isString(v.course) &&
    isString(v.item) &&
    isString(v.code) &&
    isString(v.rev) &&
    isString(v.updatedAt)
  );
}

const sameItem = (a: ItemProgress, b: ItemProgress) =>
  a.state === b.state &&
  a.attempts === b.attempts &&
  a.answer === b.answer &&
  a.hints === b.hints &&
  a.revealed === b.revealed &&
  a.updatedAt === b.updatedAt;

/**
 * Merges a backup into what's stored. Lectures, course state and drafts: the
 * newer record wins. Items: merged by `mergeItem`. Returns how many lectures
 * and items changed. Throws on a file that isn't a backup from this site, or
 * comes from a newer version. Version 1 files have no items or drafts.
 */
export async function importBackup(
  data: unknown,
): Promise<{ lectures: number; items: number }> {
  const backup = data as Partial<Record<keyof Backup, unknown>> | null;
  if (
    backup?.format !== BACKUP_FORMAT ||
    !Array.isArray(backup.lectures) ||
    !Array.isArray(backup.courses)
  ) {
    throw new BackupError("That file isn't a progress backup from this site.");
  }
  if (typeof backup.version !== "number" || backup.version > BACKUP_VERSION) {
    throw new BackupError(
      "That backup is from a newer version of this page. Reload and try again.",
    );
  }
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  // Rebuilt from known fields, so nothing extra in the file is stored.
  const lectures: LectureProgress[] = backup.lectures
    .filter(isLecture)
    .map((r) => ({
      course: r.course,
      video: r.video,
      positionSec: r.positionSec,
      durationSec: r.durationSec,
      done: r.done,
      updatedAt: r.updatedAt,
    }));
  const courses: CourseState[] = backup.courses.filter(isCourse).map((r) => ({
    course: r.course,
    lastVideo: r.lastVideo,
    startedAt: r.startedAt,
    updatedAt: r.updatedAt,
  }));
  const items: ItemProgress[] = list(backup.items)
    .filter(isItem)
    .map((r) => ({
      course: r.course,
      item: r.item,
      kind: r.kind,
      state: r.state,
      attempts: r.attempts,
      ...(r.answer !== undefined && { answer: r.answer }),
      ...(r.hints !== undefined && { hints: r.hints }),
      ...(r.revealed !== undefined && { revealed: r.revealed }),
      updatedAt: r.updatedAt,
    }));
  const drafts: Draft[] = list(backup.drafts)
    .filter(isDraft)
    .map((r) => ({
      course: r.course,
      item: r.item,
      code: r.code,
      rev: r.rev,
      updatedAt: r.updatedAt,
    }));

  const db = await openDb();
  const tx = db.transaction([LECTURES, COURSES, ITEMS, DRAFTS], "readwrite");
  const lectureStore = tx.objectStore(LECTURES);
  const courseStore = tx.objectStore(COURSES);
  const itemStore = tx.objectStore(ITEMS);
  const draftStore = tx.objectStore(DRAFTS);
  const restored = { lectures: 0, items: 0 };
  await Promise.all([
    ...lectures.map(async (row) => {
      const prev = await done<LectureProgress | undefined>(
        lectureStore.get([row.course, row.video]),
      );
      if (!prev || prev.updatedAt < row.updatedAt) {
        lectureStore.put(row);
        restored.lectures++;
      }
    }),
    ...courses.map(async (row) => {
      const prev = await done<CourseState | undefined>(
        courseStore.get(row.course),
      );
      if (!prev || prev.updatedAt < row.updatedAt) courseStore.put(row);
    }),
    ...items.map(async (row) => {
      const prev = await done<ItemProgress | undefined>(
        itemStore.get([row.course, row.item]),
      );
      const next = prev ? mergeItem(prev, row) : row;
      if (!prev || !sameItem(prev, next)) {
        itemStore.put(next);
        restored.items++;
      }
    }),
    ...drafts.map(async (row) => {
      const prev = await done<Draft | undefined>(
        draftStore.get([row.course, row.item]),
      );
      if (!prev || prev.updatedAt < row.updatedAt) draftStore.put(row);
    }),
  ]);
  await committed(tx);
  notify();
  return restored;
}

/**
 * Asks the browser not to clear this site's storage when space runs low.
 * Browsers may still say no, and Safari clears it after 7 days without a
 * visit regardless; that's what backups are for. Firefox may show a prompt,
 * so call it after a deliberate action, never while the visitor types.
 */
export function requestPersistence(): void {
  navigator.storage?.persist?.().catch(() => {});
}
