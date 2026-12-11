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
  isOutOfDate,
  openLesson,
  readItems,
  requestPersistence,
  setLessonDone,
  subscribe,
} from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";
import type { Items } from "./progress";

/**
 * loading: before the first read (and on the server). unavailable: no
 * IndexedDB (private mode, blocked storage). outdated: another tab upgraded
 * the database past this page's code.
 */
type StorageStatus = "loading" | "ready" | "unavailable" | "outdated";

type CourseProgressValue = {
  course: string;
  status: StorageStatus;
  items: Items;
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
  const [value, setValue] = useState<CourseProgressValue>({
    course,
    status: "loading",
    items: {},
  });
  useEffect(() => {
    let live = true;
    const load = () =>
      readItems(course)
        .then((items) => live && setValue({ course, status: "ready", items }))
        .catch(
          (error: unknown) =>
            live &&
            setValue((v) => ({
              ...v,
              status: isOutOfDate(error) ? "outdated" : "unavailable",
            })),
        );
    load();
    const unsubscribe = subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [course]);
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

type LessonValue = {
  course: string;
  lesson: string;
  items: LessonItemRef[];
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
  children,
}: {
  course: string;
  lesson: string;
  items: LessonItemRef[];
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
      await setLessonDone(course, lesson, done);
      if (done) capture("lesson_completed", { course, lesson });
      if (!askedPersistence) {
        askedPersistence = true;
        requestPersistence();
      }
    },
    [course, lesson],
  );

  const value = useMemo(
    () => ({ course, lesson, items, setDone }),
    [course, lesson, items, setDone],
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
