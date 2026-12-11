import { allLessons, type Lesson } from "content-collections";
import {
  buildOutline,
  checkLessons,
  type OutlineStage,
  visibleLessons,
} from "./catalog";
import type { Course } from "./courses";

/** The course's lessons a visitor can open, in order. Throws on bad frontmatter. */
export function getLessons(course: Course): Lesson[] {
  checkLessons(course, allLessons);
  return visibleLessons(course, allLessons);
}

export function getLesson(course: Course, slug: string): Lesson | undefined {
  return getLessons(course).find((l) => l.slug === slug);
}

export function getOutline(course: Course): OutlineStage[] {
  return buildOutline(course, getLessons(course));
}
