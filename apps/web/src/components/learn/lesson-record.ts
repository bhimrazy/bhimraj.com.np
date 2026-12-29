import {
  openLesson,
  requestPersistence,
  setLessonDone,
} from "@/components/resources/learning-db";
import { capture } from "@/lib/analytics";

/** Records a visit, which also picks the "Continue" target. */
export function recordVisit(course: string, lesson: string) {
  openLesson(course, lesson)
    .then((first) => {
      if (first) capture("lesson_started", { course, lesson });
    })
    // No storage: every visit is new, so count it.
    .catch(() => capture("lesson_started", { course, lesson }));
}

// Asked once per page load, after the first deliberate save.
let askedPersistence = false;

/** Marks a lesson done or not. Rejects when the browser can't save. */
export async function recordDone(
  course: string,
  lesson: string,
  done: boolean,
) {
  const first = await setLessonDone(course, lesson, done);
  if (first) capture("lesson_completed", { course, lesson });
  if (!askedPersistence) {
    askedPersistence = true;
    requestPersistence();
  }
}
