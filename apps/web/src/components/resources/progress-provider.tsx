"use client";

import { createContext, type ReactNode, use, useEffect, useState } from "react";
import {
  type CourseStatus,
  courseStatus,
  type ProgressCourse,
} from "./course-progress";
import { readCourse, subscribe } from "./learning-db";

/** Null until IndexedDB answers, and for good when it can't. */
const ProgressContext = createContext<ReadonlyMap<string, CourseStatus> | null>(
  null,
);

async function readAll(
  courses: ProgressCourse[],
): Promise<Map<string, CourseStatus>> {
  const statuses = new Map<string, CourseStatus>();
  const stored = await Promise.all(courses.map((c) => readCourse(c.slug)));
  courses.forEach((course, i) => {
    const p = stored[i];
    if (!p) return;
    const status = courseStatus(course, {
      lastVideo: p.state?.lastVideo ?? null,
      done: new Set(
        Object.values(p.lectures)
          .filter((l) => l.done)
          .map((l) => l.video),
      ),
      updatedAt: p.state?.updatedAt ?? null,
    });
    if (status) statuses.set(course.slug, status);
  });
  return statuses;
}

/**
 * Reads the visitor's saved progress once for the whole page, so the hero
 * panel and the cards agree, and re-reads when another tab saves.
 */
export function ProgressProvider({
  courses,
  children,
}: {
  courses: ProgressCourse[];
  children: ReactNode;
}) {
  const [statuses, setStatuses] = useState<Map<string, CourseStatus> | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    const load = () =>
      readAll(courses)
        .then((s) => live && setStatuses(s))
        // No IndexedDB (private mode, old browser): the page stays as served.
        .catch(() => {});
    load();
    const unsubscribe = subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [courses]);
  return <ProgressContext value={statuses}>{children}</ProgressContext>;
}

export function useCourseStatuses(): ReadonlyMap<string, CourseStatus> | null {
  return use(ProgressContext);
}
