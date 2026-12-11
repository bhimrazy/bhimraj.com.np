import { describe, expect, it } from "vitest";
import { navLinks } from "@/components/header/nav-links";
import {
  buildOutline,
  checkLessons,
  type LessonMeta,
  learnIndexPaths,
  liveCourses,
  llmsCourses,
  sitemapPaths,
  visibleLessons,
} from "@/components/learn/catalog";
import { type Course, rustCourse } from "@/components/learn/courses";
import { nextStep, stageProgress } from "@/components/learn/progress";
import type { ItemProgress } from "@/components/resources/learning-db";
import { buildLlmsTxt } from "@/lib/llms";
import { pageMetadata } from "@/lib/metadata";

const lesson = (over: Partial<LessonMeta>): LessonMeta => ({
  course: "rust",
  slug: "first-run",
  title: "Run your first Rust program",
  stage: 1,
  order: 1,
  summary: "s",
  minutes: 10,
  status: "published",
  ai: "use",
  goals: ["g"],
  ...over,
});

const LESSONS = [
  lesson({ slug: "top-five", title: "Find the top five", order: 3 }),
  lesson({}),
  lesson({
    slug: "count-words",
    title: "Count each word",
    order: 2,
    status: "draft",
  }),
  lesson({ course: "other", slug: "elsewhere" }),
];

const draft: Course = { ...rustCourse, status: "draft" };
const live: Course = { ...rustCourse, status: "live" };

describe("visibleLessons", () => {
  it("shows draft lessons while the course is a draft, in course order", () => {
    expect(visibleLessons(draft, LESSONS).map((l) => l.slug)).toEqual([
      "first-run",
      "count-words",
      "top-five",
    ]);
  });

  it("hides draft lessons once the course is live", () => {
    expect(visibleLessons(live, LESSONS).map((l) => l.slug)).toEqual([
      "first-run",
      "top-five",
    ]);
  });
});

describe("checkLessons", () => {
  it("throws on an unknown stage or a repeated place", () => {
    expect(() => checkLessons(live, [lesson({ stage: 42 })])).toThrow(/42/);
    expect(() =>
      checkLessons(live, [lesson({}), lesson({ slug: "dupe" })]),
    ).toThrow(/"first-run" and "dupe"/);
    expect(() => checkLessons(live, LESSONS)).not.toThrow();
  });
});

describe("listing a course", () => {
  it("leaves a draft course out of the sitemap and llms.txt", () => {
    expect(sitemapPaths(draft, LESSONS)).toEqual([]);
    expect(llmsCourses([draft], LESSONS)).toEqual([]);
  });

  it("lists a live course and its published lessons", () => {
    expect(sitemapPaths(live, LESSONS)).toEqual([
      "/learn/rust",
      "/learn/rust/first-run",
      "/learn/rust/top-five",
    ]);
    const courses = llmsCourses([live], LESSONS);
    expect(courses[0]?.lessons).toEqual([
      "Run your first Rust program",
      "Find the top five",
    ]);
    const text = buildLlmsTxt({ posts: [], projects: [], paths: [], courses });
    expect(text).toContain("## Courses");
    expect(text).toContain("](https://bhimraj.com.np/learn/rust):");
  });

  it("hides /learn and the Learn nav item until a course is live", () => {
    expect(liveCourses([draft])).toEqual([]);
    expect(learnIndexPaths([draft])).toEqual([]);
    expect(navLinks([draft]).map((l) => l.href)).not.toContain("/learn");
    expect(
      buildLlmsTxt({ posts: [], projects: [], paths: [], courses: [] }),
    ).not.toContain("/learn");

    expect(liveCourses([draft, live])).toEqual([live]);
    expect(learnIndexPaths([draft, live])).toEqual(["/learn"]);
    expect(navLinks([draft, live]).at(-1)).toEqual({
      label: "Learn",
      href: "/learn",
    });
    const text = buildLlmsTxt({
      posts: [],
      projects: [],
      paths: [],
      courses: llmsCourses([live], LESSONS),
    });
    expect(text).toContain("](https://bhimraj.com.np/learn):");
  });

  it("marks noindex pages for robots only when asked", () => {
    const base = { title: "t", description: "d", path: "/x" } as const;
    expect(pageMetadata(base).robots).toBeUndefined();
    expect(pageMetadata({ ...base, noindex: true }).robots).toEqual({
      index: false,
      follow: true,
    });
  });

  it("leaves images to the segment's own card, and types lessons as articles", () => {
    const base = { title: "t", description: "d", path: "/x" } as const;
    const meta = pageMetadata({ ...base, ownCard: true, type: "article" });
    expect(meta.openGraph).toMatchObject({ type: "article" });
    expect(meta.openGraph).not.toHaveProperty("images");
    expect(meta.twitter).not.toHaveProperty("images");
    expect(pageMetadata(base).openGraph).toMatchObject({ type: "website" });
  });
});

describe("nextStep", () => {
  const outline = buildOutline(draft, visibleLessons(draft, LESSONS));
  const seen = (slug: string, at: string, state: "seen" | "done" = "seen") =>
    ({
      [`lesson:${slug}`]: {
        course: "learn/rust",
        item: `lesson:${slug}`,
        kind: "lesson",
        state,
        attempts: 0,
        updatedAt: at,
      } satisfies ItemProgress,
    }) as Record<string, ItemProgress>;

  it("starts at the first lesson when nothing is stored", () => {
    expect(nextStep(outline, {})).toMatchObject({
      kind: "start",
      lesson: { slug: "first-run", number: "1.1" },
    });
  });

  it("continues the last lesson opened that isn't done", () => {
    const items = {
      ...seen("first-run", "2026-12-01", "done"),
      ...seen("top-five", "2026-12-03"),
      ...seen("count-words", "2026-12-02"),
    };
    expect(nextStep(outline, items)?.lesson.slug).toBe("top-five");
  });

  it("falls back to the first unfinished lesson", () => {
    const items = seen("first-run", "2026-12-01", "done");
    expect(nextStep(outline, items)).toMatchObject({
      kind: "continue",
      lesson: { slug: "count-words" },
    });
  });

  it("only reviews while a stage still has draft lessons", () => {
    const items = {
      ...seen("first-run", "1", "done"),
      ...seen("count-words", "2", "done"),
      ...seen("top-five", "3", "done"),
    };
    expect(nextStep(outline, items)?.kind).toBe("review");
    expect(stageProgress(items, outline[0]).state).not.toBe("done");
  });

  it("is caught up when every lesson of complete stages is done", () => {
    const published = buildOutline(live, visibleLessons(live, LESSONS));
    const items = {
      ...seen("first-run", "1", "done"),
      ...seen("top-five", "3", "done"),
    };
    expect(nextStep(published, items)).toMatchObject({
      kind: "caught-up",
      stage: { n: 1 },
    });
    expect(stageProgress(items, published[0]).state).toBe("done");
  });

  it("never counts planned stages as lessons", () => {
    expect(
      outline.filter((s) => s.planned).every((s) => s.lessons.length === 0),
    ).toBe(true);
    expect(outline[0].lessons.map((l) => l.number)).toEqual([
      "1.1",
      "1.2",
      "1.3",
    ]);
  });
});
