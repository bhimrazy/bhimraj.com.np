import { describe, expect, it } from "vitest";
import {
  alsoCovers,
  type CatalogueEntry,
  courseCode,
  coverWord,
  filtersToSearch,
  groupForAll,
  groupOf,
  groupsOf,
  kindSections,
  kindSummary,
  matches,
  NO_FILTERS,
  parseFilters,
  recommendedFirst,
  sizeLabel,
  titleWithoutCode,
  yearsOf,
} from "@/components/resources/catalogue";
import {
  continueHref,
  courseStatus,
  inProgress,
  type ProgressCourse,
} from "@/components/resources/course-progress";
import {
  GROUP_INFO,
  RESOURCE_TOPICS,
  TOPIC_GROUP,
  TOPIC_GROUPS,
} from "@/components/resources/taxonomy";

describe("courseCode", () => {
  it.each([
    ["CS336: Language Modeling from Scratch", "CS336"],
    ["CME 295: Transformers & Large Language Models", "CME 295"],
    ["6.5940: TinyML and Efficient AI Computing", "6.5940"],
    ["11-711: Advanced NLP", "11-711"],
    ["COS 597G: Understanding Large Language Models", "COS 597G"],
    ["CS294/194-196: Large Language Model Agents", "CS294"],
    ["15-445/645: Database Systems", "15-445"],
  ])("finds the code in %s", (title, code) => {
    expect(courseCode(title)).toBe(code);
  });

  it.each([
    "Neural Networks: Zero to Hero",
    "Site Reliability Engineering",
    "How always-on agents work",
    "Lecture 3 of the course on deep learning: notes",
  ])("finds none in %s", (title) => {
    expect(courseCode(title)).toBeNull();
  });

  it("drops the code from the title", () => {
    expect(titleWithoutCode("CS329Z: Engineering AI Agents")).toBe(
      "Engineering AI Agents",
    );
    expect(titleWithoutCode("Neural Networks: Zero to Hero")).toBe(
      "Neural Networks: Zero to Hero",
    );
  });
});

describe("coverWord", () => {
  const entry = {
    title: "How always-on agents work",
    people: ["Lee Robinson"],
    source: "Stanford CS146S",
  };

  it("prefers the cover field", () => {
    expect(coverWord({ ...entry, cover: "SRE" })).toBe("SRE");
  });

  it("uses the course code next", () => {
    expect(coverWord({ ...entry, title: "CS336: Language Modeling" })).toBe(
      "CS336",
    );
  });

  it("falls back to the first person's surname, then the source", () => {
    expect(coverWord(entry)).toBe("Robinson");
    expect(coverWord({ ...entry, people: [] })).toBe("Stanford CS146S");
  });
});

describe("sizeLabel", () => {
  const base = { video: false, lectureCount: 0, totalSec: 0 } as const;
  it("counts lectures and hours", () => {
    expect(
      sizeLabel({ ...base, kind: "course", lectureCount: 18, totalSec: 82800 }),
    ).toBe("18 lectures · 23h");
    expect(
      sizeLabel({ ...base, kind: "course", lectureCount: 1, totalSec: 3120 }),
    ).toBe("1 lecture · 52m");
  });

  it("names the kind once when there are no lectures", () => {
    expect(sizeLabel({ ...base, kind: "book" })).toBe("Book");
    expect(sizeLabel({ ...base, kind: "talk", video: true })).toBe("Talk");
    expect(sizeLabel({ ...base, kind: "course" })).toBe("Course site");
    expect(sizeLabel({ ...base, kind: "course", video: true })).toBe(
      "Video lectures",
    );
  });
});

describe("topic groups", () => {
  it("puts every topic in a group that has a label and a hue", () => {
    for (const topic of RESOURCE_TOPICS) {
      const group = TOPIC_GROUP[topic];
      expect(TOPIC_GROUPS).toContain(group);
      expect(GROUP_INFO[group].hue).toBeTruthy();
    }
  });

  it("files an entry under its first topic, and finds it under all", () => {
    expect(groupOf(["dev-workflow", "llms"])).toBe("agents");
    expect(groupsOf(["efficient-ai", "ml-systems", "llms"])).toEqual([
      "llms",
      "ml-systems",
    ]);
  });
});

function entry(
  slug: string,
  over: Partial<CatalogueEntry> = {},
): CatalogueEntry {
  return {
    slug,
    title: slug,
    kind: "course",
    source: "Stanford",
    people: [],
    topics: ["llms"],
    tldr: "",
    terms: [],
    cover: slug,
    recommended: false,
    ...over,
  };
}

describe("groupForAll", () => {
  const entries = [
    entry("book", { kind: "book", topics: ["sre"] }),
    entry("talk", { kind: "talk", topics: ["agents"] }),
    entry("agents-course", { topics: ["agents", "llms"] }),
    entry("pick", { topics: ["agents"], recommended: true }),
    entry("llm", { topics: ["llms"] }),
  ];

  it("puts Recommended first, then groups in taxonomy order, courses first", () => {
    expect(
      groupForAll(entries).map((g) => [g.id, g.items.map((e) => e.slug)]),
    ).toEqual([
      ["recommended", ["pick"]],
      ["llms", ["llm"]],
      ["agents", ["agents-course", "talk"]],
      ["reliability", ["book"]],
    ]);
  });

  it("lists every entry exactly once", () => {
    const listed = groupForAll(entries).flatMap((g) => g.items);
    expect(listed.map((e) => e.slug).sort()).toEqual(
      entries.map((e) => e.slug).sort(),
    );
  });

  it("points to entries filed under another topic, when there are any", () => {
    expect(alsoCovers(entries, "llms", 1)).toBe("1 more also covers LLMs");
    expect(alsoCovers(entries, "agents", 1)).toBe("2 more also cover Agents");
    expect(alsoCovers(entries, "reliability", 1)).toBeNull();
  });

  it("leaves out empty groups, Recommended included", () => {
    const ids = groupForAll([entry("llm")]).map((g) => g.id);
    expect(ids).toEqual(["llms"]);
  });

  it("orders a filtered view with recommended entries first", () => {
    expect(recommendedFirst(entries).map((e) => e.slug)).toEqual([
      "pick",
      "agents-course",
      "llm",
      "book",
      "talk",
    ]);
  });
});

describe("kindSections", () => {
  it("splits a topic page by kind, courses first, empty kinds left out", () => {
    const sections = kindSections([
      entry("article", { kind: "article" }),
      entry("course"),
      entry("book", { kind: "book" }),
      entry("blog", { kind: "blog" }),
    ]);
    expect(sections.map((s) => [s.kind, s.items.map((e) => e.slug)])).toEqual([
      ["course", ["course"]],
      ["book", ["book"]],
      ["blog", ["blog"]],
      ["article", ["article"]],
    ]);
  });
});

describe("filters", () => {
  const r = entry("cs329z", {
    title: "CS329Z: Engineering AI Agents",
    topics: ["agents", "llms"],
    people: ["Diyi Yang"],
    terms: ["Autumn 2026"],
  });

  it("matches a topic group by any of the entry's topics", () => {
    expect(matches(r, { ...NO_FILTERS, topic: "llms" })).toBe(true);
    expect(matches(r, { ...NO_FILTERS, topic: "reliability" })).toBe(false);
  });

  it("needs every word of the query", () => {
    expect(matches(r, { ...NO_FILTERS, q: "yang agents" })).toBe(true);
    expect(matches(r, { ...NO_FILTERS, q: "yang quantum" })).toBe(false);
  });

  it("finds a blog by the title of one of its posts", () => {
    const blog = entry("blog", {
      kind: "blog",
      posts: [{ title: "Inside vLLM" }],
    });
    expect(matches(blog, { ...NO_FILTERS, q: "vllm" })).toBe(true);
    expect(matches(blog, { ...NO_FILTERS, q: "tpu" })).toBe(false);
  });

  it("reads a group, or a topic as its group, from the URL", () => {
    expect(parseFilters("?topic=agents&q=dspy", ["book"])).toEqual({
      topic: "agents",
      kind: null,
      year: null,
      q: "dspy",
    });
    expect(parseFilters("?topic=sre", ["book"]).topic).toBe("reliability");
    expect(parseFilters("?topic=security", ["book"]).topic).toBe("security");
    expect(parseFilters("?topic=constructor", ["book"]).topic).toBeNull();
  });

  it("reads a kind only when the list has it", () => {
    expect(parseFilters("?kind=book", ["book"]).kind).toBe("book");
    expect(parseFilters("?kind=course", ["book"]).kind).toBeNull();
    expect(parseFilters("?topic=llms&kind=book", ["book"]).kind).toBe("book");
  });

  it("finds articles, papers and talks as short pieces, with a topic too", () => {
    const list = (
      ["course", "book", "blog", "article", "paper", "talk"] as const
    )
      .map((kind) => entry(kind, { kind, topics: ["security"] }))
      .concat(entry("llm-article", { kind: "article" }));
    const found = (f: Partial<typeof NO_FILTERS>) =>
      list
        .filter((e) => matches(e, { ...NO_FILTERS, ...f }))
        .map((e) => e.slug);
    expect(found({ kind: "short" })).toEqual([
      "article",
      "paper",
      "talk",
      "llm-article",
    ]);
    expect(found({ kind: "short", topic: "security" })).toEqual([
      "article",
      "paper",
      "talk",
    ]);
  });

  it("keeps short pieces in the URL, when the list has any", () => {
    const short = parseFilters("?topic=sre&kind=short", ["course", "article"]);
    expect(short.kind).toBe("short");
    expect(filtersToSearch(short)).toBe("?topic=reliability&kind=short");
    expect(parseFilters("?kind=short", ["course", "book"]).kind).toBeNull();
    expect(parseFilters("?kind=long", ["article"]).kind).toBeNull();
  });

  it("writes only what is set", () => {
    expect(filtersToSearch(NO_FILTERS)).toBe("");
    expect(
      filtersToSearch({ topic: "llms", kind: null, year: null, q: " gpu " }),
    ).toBe("?topic=llms&q=gpu");
    expect(filtersToSearch({ ...NO_FILTERS, year: 2026 })).toBe("?year=2026");
  });

  it("reads a four-digit year and ignores anything else", () => {
    expect(parseFilters("?year=2026", ["book"]).year).toBe(2026);
    expect(parseFilters("?year=26", ["book"]).year).toBeNull();
    expect(parseFilters("?year=2026x", ["book"]).year).toBeNull();
  });
});

describe("yearsOf", () => {
  it("takes every year from every term, newest first", () => {
    expect(yearsOf(["Spring 2026", "Fall 2024", "2024"])).toEqual([2026, 2024]);
  });

  it("expands ranges written with a dash or an en dash", () => {
    expect(yearsOf(["2022–2024"])).toEqual([2024, 2023, 2022]);
    expect(yearsOf(["2019-2020"])).toEqual([2020, 2019]);
  });

  it("has no years for undated entries", () => {
    expect(yearsOf([])).toEqual([]);
    expect(yearsOf(["V5"])).toEqual([]);
  });
});

describe("matches by year", () => {
  const multi = entry("multi", { terms: ["Spring 2026", "Fall 2024"] });
  it("keeps an entry when any of its editions ran that year", () => {
    expect(matches(multi, { ...NO_FILTERS, year: 2024 })).toBe(true);
    expect(matches(multi, { ...NO_FILTERS, year: 2025 })).toBe(false);
  });
});

describe("kindSummary", () => {
  it("counts each kind in taxonomy order", () => {
    expect(kindSummary(["talk", "course", "book", "course", "book"])).toBe(
      "2 courses, 2 books and 1 talk",
    );
    expect(kindSummary(["course"])).toBe("1 course");
  });
});

describe("courseStatus", () => {
  const course: ProgressCourse = {
    slug: "cs336",
    code: "CS336",
    editions: [
      {
        id: "spring-2026",
        lectures: [
          { id: "a1", title: "Overview" },
          { id: "a2", title: "Tokenization" },
          { id: "a3", title: "Resource accounting" },
        ],
      },
      {
        id: "spring-2025",
        lectures: [
          { id: "b1", title: "Overview" },
          { id: "b2", title: "Tokenization" },
        ],
      },
    ],
  };
  const stored = (over: Partial<Parameters<typeof courseStatus>[1]> = {}) => ({
    lastVideo: null,
    done: new Set<string>(),
    updatedAt: "2026-12-01T00:00:00Z",
    ...over,
  });

  it("is null for a course never started", () => {
    expect(courseStatus(course, stored())).toBeNull();
  });

  it("follows the lecture last played, into its edition", () => {
    const s = courseStatus(
      course,
      stored({ lastVideo: "b2", done: new Set(["b1", "a1"]) }),
    );
    expect(s).toMatchObject({
      edition: "spring-2025",
      isDefault: false,
      watched: 1,
      total: 2,
      current: { id: "b2" },
    });
    expect(s && continueHref(s)).toBe("/resources/cs336?term=spring-2025&v=b2");
  });

  it("with ticks only, picks the edition with most and the next lecture", () => {
    const s = courseStatus(course, stored({ done: new Set(["a1", "a2"]) }));
    expect(s).toMatchObject({
      edition: "spring-2026",
      watched: 2,
      current: { id: "a3", title: "Resource accounting" },
    });
    expect(s && continueHref(s)).toBe("/resources/cs336?v=a3");
  });

  it("lists unfinished courses, most recent first, up to three", () => {
    const at = (slug: string, updatedAt: string, watched: number) => ({
      slug,
      code: slug,
      edition: "x",
      isDefault: true,
      watched,
      total: 3,
      current: { id: "v", title: "t" },
      updatedAt,
    });
    const list = inProgress([
      at("old", "2026-01-01", 1),
      at("done", "2026-12-01", 3),
      at("new", "2026-11-01", 2),
      at("mid", "2026-06-01", 1),
      at("older", "2025-01-01", 1),
    ]);
    expect(list.map((s) => s.slug)).toEqual(["new", "mid", "old"]);
  });
});
