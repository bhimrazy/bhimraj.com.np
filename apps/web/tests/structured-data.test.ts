import { describe, expect, it } from "vitest";
import { courseTeaches } from "@/components/learn/catalog";
import { type Course, rustCourse } from "@/components/learn/courses";
import {
  buildBreadcrumbJsonLd,
  buildCourseJsonLd,
  buildLearnCourseJsonLd,
  buildLessonJsonLd,
  buildResourceCollectionJsonLd,
} from "@/lib/structured-data";

const SITE = "https://bhimraj.com.np";

const course = buildLearnCourseJsonLd({
  title: "Learn Rust by building a tokenizer",
  description: "For Python developers.",
  path: "/learn/rust",
  teaches: ["Variables", "HashMap"],
  educationalLevel: "Beginner",
  prerequisites: ["Python"],
});

const lesson = buildLessonJsonLd({
  title: "Count each word",
  description: "Count words with a `HashMap`.",
  path: "/learn/rust/count-words",
  minutes: 14,
  goals: ["Create a `HashMap` and add to it"],
  educationalLevel: "Beginner",
  course: { title: "Learn Rust by building a tokenizer", path: "/learn/rust" },
});

describe("buildLearnCourseJsonLd", () => {
  it("describes a free, online course by the site's author", () => {
    expect(course).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Course",
      "@id": `${SITE}/learn/rust#course`,
      name: "Learn Rust by building a tokenizer",
      description: "For Python developers.",
      url: `${SITE}/learn/rust`,
      inLanguage: "en",
      isAccessibleForFree: true,
      educationalLevel: "Beginner",
      teaches: ["Variables", "HashMap"],
      coursePrerequisites: ["Python"],
      provider: { "@type": "Person", name: "Bhimraj Yadav", url: SITE },
      offers: { "@type": "Offer", category: "Free", price: 0 },
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: ["online", "asynchronous"],
      },
    });
  });

  it("claims nothing it can't back up", () => {
    const keys = Object.keys(course);
    for (const key of ["aggregateRating", "review", "datePublished"]) {
      expect(keys).not.toContain(key);
    }
    expect(course.hasCourseInstance).not.toHaveProperty("startDate");
    expect(course.hasCourseInstance).not.toHaveProperty("courseWorkload");
  });

  it("leaves teaches out when no stage is written", () => {
    expect(
      buildLearnCourseJsonLd({
        title: "t",
        description: "d",
        path: "/learn/x",
        teaches: [],
        educationalLevel: "Beginner",
        prerequisites: [],
      }),
    ).not.toHaveProperty("teaches");
  });
});

describe("buildLessonJsonLd", () => {
  it("is an Article that is part of the course, by @id", () => {
    expect(lesson).toMatchObject({
      "@type": "Article",
      headline: "Count each word",
      url: `${SITE}/learn/rust/count-words`,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${SITE}/learn/rust/count-words`,
      },
      learningResourceType: "Lesson",
      timeRequired: "PT14M",
      author: { "@type": "Person", name: "Bhimraj Yadav" },
      isPartOf: {
        "@type": "Course",
        "@id": course["@id"],
        name: course.name,
        url: course.url,
      },
    });
  });

  it("drops Markdown backticks from text fields", () => {
    expect(lesson.description).toBe("Count words with a HashMap.");
    expect(lesson.teaches).toEqual(["Create a HashMap and add to it"]);
  });

  it("has no dates, since lessons don't record them", () => {
    expect(lesson).not.toHaveProperty("datePublished");
    expect(lesson).not.toHaveProperty("dateModified");
  });

  it("serialises to plain JSON", () => {
    expect(JSON.parse(JSON.stringify(lesson))).toEqual(lesson);
  });
});

describe("course breadcrumbs", () => {
  it("go Home → course → lesson with absolute URLs, skipping /learn", () => {
    const trail = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Learn Rust by building a tokenizer", path: "/learn/rust" },
      { name: "Count each word", path: "/learn/rust/count-words" },
    ]);
    expect(trail.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Learn Rust by building a tokenizer",
        item: `${SITE}/learn/rust`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "Count each word",
        item: `${SITE}/learn/rust/count-words`,
      },
    ]);
  });
});

describe("courseTeaches", () => {
  it("lists the ideas of written stages only, one per entry", () => {
    const one: Course = {
      ...rustCourse,
      stages: [
        {
          ...rustCourse.stages[0],
          ideas: "Variables, loops",
          status: "written",
        },
        { ...rustCourse.stages[1], ideas: "Structs", status: "planned" },
      ],
    };
    expect(courseTeaches(one)).toEqual(["Variables", "loops"]);
  });
});

describe("buildCourseJsonLd", () => {
  it("lists one CourseInstance per edition, under the one page url", () => {
    const course = buildCourseJsonLd({
      title: "6.5940",
      tldr: "Efficient AI.",
      slug: "mit-6-5940",
      url: "https://a.edu/2026",
      source: "MIT Han Lab",
      people: ["Song Han"],
      editions: [
        {
          term: "Fall 2026",
          url: "https://a.edu/2026",
          people: ["Song Han"],
          totalSec: 7200,
        },
        {
          term: "Fall 2024",
          url: "https://a.edu/2024",
          people: [],
          totalSec: 0,
        },
      ],
    });
    expect(course.url).toMatch(/\/resources\/mit-6-5940$/);
    expect(course.hasCourseInstance).toEqual([
      {
        "@type": "CourseInstance",
        courseMode: "online",
        name: "Fall 2026",
        url: "https://a.edu/2026",
        courseWorkload: "PT2H",
        instructor: [{ "@type": "Person", name: "Song Han" }],
      },
      {
        "@type": "CourseInstance",
        courseMode: "online",
        name: "Fall 2024",
        url: "https://a.edu/2024",
      },
    ]);
  });
});

describe("buildResourceCollectionJsonLd", () => {
  const base = {
    title: "CME 295",
    url: "https://cme295.stanford.edu",
    kind: "course",
    source: "Stanford",
    people: [],
    tldr: "LLMs.",
  };
  const list = (r: object) =>
    (
      buildResourceCollectionJsonLd({
        path: "/resources",
        name: "n",
        description: "d",
        resources: [{ ...base, ...r } as never],
      }).mainEntity as {
        itemListElement: { item: { url: string; sameAs?: string } }[];
      }
    ).itemListElement[0].item;

  it("links entries with a page to the site and keeps the external URL as sameAs", () => {
    expect(list({ slug: "cme-295", hasPage: true })).toMatchObject({
      url: `${SITE}/resources/cme-295`,
      sameAs: base.url,
    });
  });

  it("types a blog as Blog", () => {
    expect(list({ kind: "blog", slug: "b", hasPage: false })).toMatchObject({
      "@type": "Blog",
    });
  });

  it("keeps the external URL when there is no page", () => {
    const item = list({ slug: "x", hasPage: false });
    expect(item.url).toBe(base.url);
    expect(item.sameAs).toBeUndefined();
  });
});
