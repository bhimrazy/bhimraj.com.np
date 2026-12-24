"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  type ItemKind,
  openLesson,
  readItems,
  requestPersistence,
  setLessonDone,
  type StorageProblem,
  storageProblem,
  subscribe,
} from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";
import type { AiMode } from "./catalog";
import type { Items } from "./progress";

/**
 * loading: before the first read (and on the server). unavailable: no
 * IndexedDB (private mode, storage off). outdated: another tab upgraded the
 * database past this page's code. blocked: another tab holds an old
 * connection; clears itself when that tab lets go.
 */
type StorageStatus = "loading" | "ready" | StorageProblem;

type CourseProgressValue = {
  course: string;
  status: StorageStatus;
  items: Items;
  /** For writers: a failed save can be the first sign the page is stale. */
  report: (error: unknown) => void;
};

const CourseProgressContext = createContext<CourseProgressValue | null>(null);

/**
 * Reads a course's items once and again on every change (this tab or
 * another), and shares them. Everything on a page reads from here, so one
 * answer is one read, not one per component.
 */
export function CourseProgressProvider({
  course,
  children,
}: {
  course: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<{ status: StorageStatus; items: Items }>({
    status: "loading",
    items: {},
  });
  useEffect(() => {
    let live = true;
    const load = () =>
      readItems(course)
        .then((items) => live && setState({ status: "ready", items }))
        .catch(
          (error: unknown) =>
            live && setState((v) => ({ ...v, status: storageProblem(error) })),
        );
    load();
    const unsubscribe = subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [course]);
  const report = useCallback((error: unknown) => {
    const problem = storageProblem(error);
    if (problem !== "unavailable") setState((v) => ({ ...v, status: problem }));
  }, []);
  const value = useMemo(
    () => ({ course, ...state, report }),
    [course, state, report],
  );
  return (
    <CourseProgressContext.Provider value={value}>
      {children}
    </CourseProgressContext.Provider>
  );
}

export function useCourseProgress(): CourseProgressValue {
  const value = useContext(CourseProgressContext);
  if (!value)
    throw new Error("useCourseProgress needs a CourseProgressProvider");
  return value;
}

/** One exercise or question in a lesson, from the collection's manifest. */
type LessonItemRef = { id: string; kind: ItemKind };

/** The lesson after this one, for "Next" after the last exercise passes. */
type NextLesson = { href: string; number: string; title: string };

/** What "Copy as Markdown" and "Copy tutor prompt" need; passed once per page. */
type LessonTools = { markdown: string; title: string; rustVersion?: string };

type LessonValue = {
  course: string;
  lesson: string;
  items: LessonItemRef[];
  next: NextLesson | null;
  tools: LessonTools | null;
  /** The lesson's AI mode; an exercise shows its own chip only when it differs. */
  ai: AiMode | null;
  /** "Mark as done" and Undo; also for completing a lesson automatically. */
  setDone: (done: boolean) => Promise<void>;
};

const LessonContext = createContext<LessonValue | null>(null);

// Asked once per page load, after the first deliberate save.
let askedPersistence = false;

/**
 * Wraps a lesson page (sidebar, body, completion block) with the course's
 * progress and the lesson's identity. Records the visit, which also picks
 * the course home's "Continue" target.
 */
export function LessonProvider({
  course,
  lesson,
  items,
  next = null,
  tools = null,
  ai = null,
  children,
}: {
  course: string;
  lesson: string;
  items: LessonItemRef[];
  next?: NextLesson | null;
  tools?: LessonTools | null;
  ai?: AiMode | null;
  children: ReactNode;
}) {
  useEffect(() => {
    openLesson(course, lesson)
      .then((first) => {
        if (first) capture("lesson_started", { course, lesson });
      })
      // No storage: every visit is new, so count it.
      .catch(() => capture("lesson_started", { course, lesson }));
  }, [course, lesson]);

  const setDone = useCallback(
    async (done: boolean) => {
      const first = await setLessonDone(course, lesson, done);
      if (first) capture("lesson_completed", { course, lesson });
      if (!askedPersistence) {
        askedPersistence = true;
        requestPersistence();
      }
    },
    [course, lesson],
  );

  const value = useMemo(
    () => ({ course, lesson, items, next, tools, ai, setDone }),
    [course, lesson, items, next, tools, ai, setDone],
  );
  return (
    <CourseProgressProvider course={course}>
      <LessonContext.Provider value={value}>{children}</LessonContext.Provider>
    </CourseProgressProvider>
  );
}

export function useLesson(): LessonValue {
  const value = useContext(LessonContext);
  if (!value) throw new Error("useLesson needs a LessonProvider");
  return value;
}
