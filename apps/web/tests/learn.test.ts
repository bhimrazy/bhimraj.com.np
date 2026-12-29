import { describe, expect, it } from "vitest";
import { navLinks } from "@/components/header/nav-links";
import {
  buildOutline,
  checkLessons,
  courseLength,
  learnIndexPaths,
  type LessonMeta,
  liveCourses,
  llmsCourses,
  locate,
  notOutYet,
  notOutYetSummary,
  requiredLessons,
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
  optional: false,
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
    // One live course: straight to it. More: the index, with a menu of them.
    expect(navLinks([draft, live]).at(-1)).toEqual({
      label: "Learn",
      href: "/learn/rust",
      section: "/learn",
    });
    const both = navLinks([live, { ...live, slug: "python" }, draft]).at(-1);
    expect(both?.href).toBe("/learn");
    expect(both?.items?.map((i) => i.href)).toEqual([
      "/learn/rust",
      "/learn/python",
    ]);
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

describe("stages not out yet", () => {
  const withStatus = (statuses: Course["stages"][number]["status"][]) =>
    buildOutline(
      {
        ...rustCourse,
        stages: rustCourse.stages.map((s, i) => ({
          ...s,
          status: statuses[i] ?? "planned",
        })),
      },
      [lesson({})],
    );

  it("names the stage being written apart from the planned ones", () => {
    const stages = withStatus(["written", "writing", "planned", "planned"]);
    expect(stages[1]).toMatchObject({ planned: true, writing: true });
    expect(notOutYet(stages[1])).toBe("being written");
    expect(notOutYet(stages[2])).toBe("planned");
    expect(notOutYetSummary(stages)).toBe(
      "Stage 2 is being written; stages 3–7 are planned",
    );
  });

  it("says planned when nothing is being written", () => {
    const stages = withStatus(["written", "planned"]);
    expect(stages.some((s) => s.writing)).toBe(false);
    expect(notOutYetSummary(stages)).toBe("Stages 2–7 are planned");
  });

  it("gives each run of the same status its own phrase", () => {
    const stages = withStatus([
      "written",
      "planned",
      "planned",
      "planned",
      "writing",
    ]);
    expect(notOutYetSummary(stages)).toBe(
      "Stages 2–4 are planned; stage 5 is being written; stages 6–7 are planned",
    );
  });

  it("does not call a stage that has lessons being written", () => {
    const stages = buildOutline(
      {
        ...rustCourse,
        stages: rustCourse.stages.map((s) => ({ ...s, status: "writing" })),
      },
      [lesson({})],
    );
    expect(stages[0]).toMatchObject({ planned: false, writing: false });
    expect(stages[1]).toMatchObject({ planned: true, writing: true });
  });
});

describe("optional lessons", () => {
  // A stage of three main-line lessons with an optional primer at the end.
  const WITH_PRIMER = [
    lesson({}),
    lesson({ slug: "count-words", order: 2, minutes: 20 }),
    lesson({ slug: "wrap-up", order: 3, minutes: 15 }),
    lesson({ slug: "primer", order: 4, minutes: 7, optional: true }),
  ];
  const outline = buildOutline(live, visibleLessons(live, WITH_PRIMER));
  const stage = outline[0];
  const done = (...slugs: string[]) =>
    Object.fromEntries(
      slugs.map((slug, i) => [
        `lesson:${slug}`,
        {
          course: "learn/rust",
          item: `lesson:${slug}`,
          kind: "lesson",
          state: "done",
          attempts: 0,
          updatedAt: String(i),
        } satisfies ItemProgress,
      ]),
    ) as Record<string, ItemProgress>;

  it("are listed but left out of the stage's count and minutes", () => {
    expect(stage.lessons.map((l) => l.slug)).toContain("primer");
    expect(stage.lessons.at(-1)).toMatchObject({
      optional: true,
      number: "1.4",
    });
    expect(requiredLessons(stage).map((l) => l.slug)).toEqual([
      "first-run",
      "count-words",
      "wrap-up",
    ]);
    expect(stage.minutes).toBe(45);
  });

  it("don't hold back stage completion or the caught-up state", () => {
    const items = done("first-run", "count-words", "wrap-up");
    expect(stageProgress(items, stage)).toMatchObject({
      state: "done",
      done: 3,
      total: 3,
    });
    expect(nextStep(outline, items)?.kind).toBe("caught-up");
  });

  it("don't count when done either", () => {
    expect(stageProgress(done("first-run", "primer"), stage)).toMatchObject({
      done: 1,
      total: 3,
    });
  });

  it("are never the Continue target", () => {
    const items = {
      ...done("first-run"),
      "lesson:primer": {
        course: "learn/rust",
        item: "lesson:primer",
        kind: "lesson",
        state: "seen",
        attempts: 0,
        updatedAt: "9",
      } satisfies ItemProgress,
    };
    expect(nextStep(outline, items)).toMatchObject({
      kind: "continue",
      lesson: { slug: "count-words" },
    });
  });

  it("don't block completion while they are drafts", () => {
    const draftPrimer = WITH_PRIMER.map((l) =>
      l.optional ? { ...l, status: "draft" as const } : l,
    );
    expect(
      buildOutline(draft, visibleLessons(draft, draftPrimer))[0],
    ).toMatchObject({ complete: true });
  });

  it("leave the milestone on the last required lesson", () => {
    expect(locate(outline, "wrap-up")).toMatchObject({
      index: 3,
      total: 3,
      closesStage: true,
      endsMainLine: true,
      next: { lesson: { slug: "primer" } },
    });
    expect(locate(outline, "primer")).toMatchObject({
      index: 0,
      closesStage: false,
    });
    expect(locate(outline, "count-words")).toMatchObject({
      closesStage: false,
      endsMainLine: false,
    });
  });

  it("lead as the course primer, outside Next and Previous", () => {
    const course: Course = { ...live, primer: "primer" };
    const withNext = [
      ...WITH_PRIMER,
      lesson({ slug: "stage-two", stage: 2, order: 1 }),
    ];
    const outline = buildOutline(course, visibleLessons(course, withNext));
    expect(outline[0].lessons.map((l) => [l.slug, l.number, l.primer])).toEqual(
      [
        ["primer", "Primer", true],
        ["first-run", "1.1", false],
        ["count-words", "1.2", false],
        ["wrap-up", "1.3", false],
      ],
    );
    expect(locate(outline, "primer")).toMatchObject({
      prev: null,
      next: { lesson: { slug: "first-run" } },
      index: 0,
    });
    expect(locate(outline, "first-run")?.prev).toBeNull();
    expect(locate(outline, "first-run")).toMatchObject({ index: 1, total: 3 });
    expect(locate(outline, "wrap-up")).toMatchObject({
      closesStage: true,
      next: { lesson: { slug: "stage-two" } },
    });
    expect(locate(outline, "stage-two")).toMatchObject({
      prev: { lesson: { slug: "wrap-up" } },
    });
    expect(nextStep(outline, {})?.lesson.slug).toBe("first-run");
    expect(courseLength(outline)).toEqual({ lessons: 4, time: "1 hour" });
  });

  it("all count in a stage that has nothing else (Extras)", () => {
    const extras = buildOutline(
      live,
      visibleLessons(live, [lesson({ stage: 8, optional: true })]),
    ).find((s) => s.n === 8);
    expect(extras && requiredLessons(extras)).toHaveLength(1);
  });
});
