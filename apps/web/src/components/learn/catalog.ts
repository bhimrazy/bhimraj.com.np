/**
 * Pure helpers over a course and its lesson files: which lessons are
 * visible, their numbering and order, and what goes in the sitemap and
 * llms.txt. No content-collections import, so tests can use it directly.
 */
import type { Course, Stage } from "./courses";

export const AI_MODES = ["no-ai", "ask", "use", "review"] as const;
export type AiMode = (typeof AI_MODES)[number];

/** The fields of a lesson file the pages use; the collection entry has them all. */
export type LessonMeta = {
  /** The course slug: the lesson file's directory. */
  course: string;
  /** The file name without `.mdx`; also the URL segment. */
  slug: string;
  title: string;
  stage: number;
  order: number;
  summary: string;
  minutes: number;
  status: "draft" | "published";
  ai: AiMode;
  goals: string[];
};

export type OutlineLesson = {
  slug: string;
  title: string;
  /** "1.2": stage, then position among the stage's visible lessons. */
  number: string;
  minutes: number;
  draft: boolean;
};

export type OutlineStage = Stage & {
  lessons: OutlineLesson[];
  /** Nothing to open yet: shown, never linked, never counted. */
  planned: boolean;
  /**
   * Finished as a stage: marked written and every lesson published. Only
   * then can it be "done" or earn its milestone.
   */
  complete: boolean;
  minutes: number;
};

export const courseHref = (course: Pick<Course, "slug">) =>
  `/learn/${course.slug}` as const;

export const lessonHref = (course: Pick<Course, "slug">, slug: string) =>
  `/learn/${course.slug}/${slug}` as const;

/**
 * Throws on a lesson whose stage isn't in the course, or two lessons with the
 * same place in it, so a typo in frontmatter fails the build.
 */
export function checkLessons(course: Course, lessons: LessonMeta[]): void {
  const stages = new Set(course.stages.map((s) => s.n));
  const places = new Map<string, string>();
  for (const lesson of lessons) {
    if (lesson.course !== course.slug) continue;
    if (!stages.has(lesson.stage)) {
      throw new Error(
        `Lesson "${lesson.slug}" is in stage ${lesson.stage}, which course "${course.slug}" doesn't have.`,
      );
    }
    const place = `${lesson.stage}.${lesson.order}`;
    const other = places.get(place);
    if (other) {
      throw new Error(
        `Lessons "${other}" and "${lesson.slug}" both have stage ${lesson.stage}, order ${lesson.order}.`,
      );
    }
    places.set(place, lesson.slug);
  }
}

/**
 * The course's lessons a visitor can open, in course order. While the course
 * is a draft, draft lessons are reachable for review; once it's live, only
 * published ones are.
 */
export function visibleLessons<T extends LessonMeta>(
  course: Course,
  lessons: T[],
): T[] {
  return lessons
    .filter(
      (l) =>
        l.course === course.slug &&
        (course.status === "draft" || l.status === "published"),
    )
    .sort((a, b) => a.stage - b.stage || a.order - b.order);
}

/** Stages with their visible lessons, numbered. Pass `visibleLessons()`. */
export function buildOutline(
  course: Course,
  visible: LessonMeta[],
): OutlineStage[] {
  return course.stages.map((stage) => {
    const lessons = visible
      .filter((l) => l.stage === stage.n)
      .map((l, i) => ({
        slug: l.slug,
        title: l.title,
        number: `${stage.n}.${i + 1}`,
        minutes: l.minutes,
        draft: l.status === "draft",
      }));
    return {
      ...stage,
      lessons,
      planned: lessons.length === 0,
      complete:
        stage.status === "written" &&
        lessons.length > 0 &&
        lessons.every((l) => !l.draft),
      minutes: lessons.reduce((sum, l) => sum + l.minutes, 0),
    };
  });
}

/** Where a lesson sits: its stage, its neighbours, and the stage after. */
export function locate(stages: OutlineStage[], slug: string) {
  const flat = stages.flatMap((stage) =>
    stage.lessons.map((lesson) => ({ stage, lesson })),
  );
  const i = flat.findIndex((e) => e.lesson.slug === slug);
  if (i < 0) return null;
  const { stage, lesson } = flat[i];
  return {
    stage,
    lesson,
    index: stage.lessons.indexOf(lesson) + 1,
    prev: flat[i - 1] ?? null,
    next: flat[i + 1] ?? null,
    /** The first stage after this one with nothing written yet. */
    upcoming:
      stages.find((s) => s.n > stage.n && s.planned && !s.optional) ?? null,
  };
}

/** What the written stages teach, one idea each; planned stages don't count. */
export function courseTeaches(course: Course): string[] {
  return course.stages
    .filter((s) => s.status === "written")
    .flatMap((s) => s.ideas.split(",").map((idea) => idea.trim()));
}

// Search engines and llms.txt see a course only once it's live.

/**
 * The courses /learn lists and the nav links to. While none is live, /learn
 * is a 404 and the nav has no Learn item, so nothing leaks.
 */
export function liveCourses<T extends Pick<Course, "status">>(all: T[]): T[] {
  return all.filter((course) => course.status === "live");
}

/** The /learn index, for the sitemap: only while a course is live. */
export function learnIndexPaths(all: Course[]): string[] {
  return liveCourses(all).length > 0 ? ["/learn"] : [];
}

/** Sitemap paths for a course: none while it's a draft. */
export function sitemapPaths(course: Course, lessons: LessonMeta[]): string[] {
  if (course.status !== "live") return [];
  return [
    courseHref(course),
    ...visibleLessons(course, lessons).map((l) => lessonHref(course, l.slug)),
  ];
}

/** llms.txt entries for the live courses among `courses`. */
export function llmsCourses(courses: Course[], lessons: LessonMeta[]) {
  return courses
    .filter((course) => course.status === "live")
    .map((course) => ({
      title: course.title,
      promise: course.promise,
      path: courseHref(course),
      lessons: visibleLessons(course, lessons).map((l) => l.title),
    }));
}
