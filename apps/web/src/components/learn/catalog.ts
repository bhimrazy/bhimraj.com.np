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
  ai?: AiMode;
  goals: string[];
  /** Off the main line: listed, but never counted or targeted. */
  optional: boolean;
};

export type OutlineLesson = {
  slug: string;
  title: string;
  /** "1.2": stage, then position among the stage's visible lessons. "Primer" for the primer. */
  number: string;
  minutes: number;
  draft: boolean;
  /** See `LessonMeta.optional`; `requiredLessons()` leaves these out. */
  optional: boolean;
  /** The course's primer (`Course.primer`): first in its stage, unnumbered. */
  primer: boolean;
};

export type OutlineStage = Stage & {
  lessons: OutlineLesson[];
  /** Nothing to open yet: shown, never linked, never counted. */
  planned: boolean;
  /** Planned, and marked as being written in `courses.ts`. */
  writing: boolean;
  /**
   * Finished as a stage: marked written and every required lesson
   * published. Only then can it be "done" or earn its milestone.
   */
  complete: boolean;
  /** Of the required lessons. */
  minutes: number;
};

/**
 * The lessons that count: for done, "x of N", Continue and the milestone.
 * A stage of only optional lessons (Extras) counts them all.
 */
export function requiredLessons(
  stage: Pick<OutlineStage, "lessons">,
): OutlineLesson[] {
  const required = stage.lessons.filter((l) => !l.optional);
  return required.length > 0 ? required : stage.lessons;
}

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
  const toOutline = (l: LessonMeta, number: string): OutlineLesson => ({
    slug: l.slug,
    title: l.title,
    number,
    minutes: l.minutes,
    draft: l.status === "draft",
    optional: l.optional,
    primer: l.slug === course.primer,
  });
  return course.stages.map((stage) => {
    const inStage = visible.filter((l) => l.stage === stage.n);
    const lessons = [
      ...inStage
        .filter((l) => l.slug === course.primer)
        .map((l) => toOutline(l, "Primer")),
      ...inStage
        .filter((l) => l.slug !== course.primer)
        .map((l, i) => toOutline(l, `${stage.n}.${i + 1}`)),
    ];
    const required = requiredLessons({ lessons });
    return {
      ...stage,
      lessons,
      planned: lessons.length === 0,
      writing: lessons.length === 0 && stage.status === "writing",
      complete:
        stage.status === "written" &&
        lessons.length > 0 &&
        required.every((l) => !l.draft),
      minutes: required.reduce((sum, l) => sum + l.minutes, 0),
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
  const required = requiredLessons(stage);
  const later = flat.slice(i + 1);
  // The primer sits outside Next/Previous: nothing leads to it, but it leads on.
  const chain = flat.filter((e) => !e.lesson.primer || e.lesson === lesson);
  const k = chain.findIndex((e) => e.lesson === lesson);
  return {
    stage,
    lesson,
    /** Place among the stage's required lessons; 0 for an optional one. */
    index: required.indexOf(lesson) + 1,
    total: required.length,
    /**
     * The last required lesson of its stage: where the stage milestone
     * goes. Optional lessons after it don't move it.
     */
    closesStage: required.at(-1) === lesson,
    /** No required lesson after this one anywhere in the course. */
    endsMainLine: !later.some((e) =>
      requiredLessons(e.stage).includes(e.lesson),
    ),
    prev: lesson.primer ? null : (chain[k - 1] ?? null),
    next: chain[k + 1] ?? null,
    /** The first stage after this one with nothing written yet. */
    upcoming:
      stages.find((s) => s.n > stage.n && s.planned && !s.optional) ?? null,
  };
}

/** "Lesson 1.2", or "The primer", for titles and cards. */
export const lessonLabel = (
  lesson: Pick<OutlineLesson, "number" | "primer">,
) => (lesson.primer ? "The primer" : `Lesson ${lesson.number}`);

/** The main line's size: lessons counted, and its time in whole hours, or in minutes under one. */
export function courseLength(stages: OutlineStage[]) {
  const lessons = stages.filter((s) => !s.optional).flatMap(requiredLessons);
  const minutes = lessons.reduce((sum, l) => sum + l.minutes, 0);
  return {
    lessons: lessons.length,
    time:
      minutes < 50
        ? `${minutes} min`
        : `${Math.max(1, Math.round(minutes / 60))} ${minutes < 90 ? "hour" : "hours"}`,
  };
}

/** How a stage with nothing out yet is described, everywhere it shows. */
export const notOutYet = (stage: Pick<OutlineStage, "writing">) =>
  stage.writing ? "being written" : "planned";

/**
 * The stages not out yet, said once, one phrase per run of neighbouring
 * stages with the same status: "Stage 5 is being written; stages 6–7 are
 * planned".
 */
export function notOutYetSummary(stages: OutlineStage[]): string | null {
  const runs: OutlineStage[][] = [];
  for (const stage of stages) {
    if (!stage.planned || stage.optional) continue;
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (run && last?.writing === stage.writing && last.n === stage.n - 1) {
      run.push(stage);
    } else {
      runs.push([stage]);
    }
  }
  if (runs.length === 0) return null;
  const text = runs
    .map((run) => {
      const word = notOutYet(run[0]);
      return run.length === 1
        ? `stage ${run[0].n} is ${word}`
        : `stages ${run[0].n}–${run.at(-1)?.n} are ${word}`;
    })
    .join("; ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** What the written stages teach, one idea each; planned stages don't count. */
export function courseTeaches(course: Course): string[] {
  return course.stages
    .filter((s) => s.status === "written")
    .flatMap((s) => s.ideas.split(",").map((idea) => idea.trim()));
}

// Search engines and llms.txt see a course only once it's live.

/**
 * The courses or labs /learn lists. While none is live, /learn is a 404 and
 * the nav has no Learn item, so nothing leaks.
 */
export function liveCourses<T extends Pick<Course, "status">>(all: T[]): T[] {
  return all.filter((course) => course.status === "live");
}

/** The /learn index, for the sitemap: only while a course is live. */
export function learnIndexPaths(all: Pick<Course, "status">[]): string[] {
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
