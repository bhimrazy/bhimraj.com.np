import { describe, expect, it } from "vitest";
import {
  byNumber,
  dropSeriesPrefix,
  earlierLine,
  keepVideo,
  normaliseEditions,
  progressElsewhere,
  selectEdition,
  termSlug,
} from "@/components/resources/editions";

const base = {
  playlistOrder: "published" as const,
  materials: [],
  people: ["Song Han"],
  hide: [],
  titles: {},
};

const edition = (term: string, extra = {}) => ({
  term,
  url: `https://a.edu/${termSlug(term)}`,
  playlistOrder: "published" as const,
  materials: [],
  hide: [],
  titles: {},
  ...extra,
});

describe("normaliseEditions", () => {
  it("builds one edition from an entry's top-level fields", () => {
    const slides = { kind: "slides" as const, url: "https://a.edu/1.pdf" };
    expect(
      normaliseEditions(
        {
          ...base,
          url: "https://a.edu",
          term: "Fall 2026",
          playlist: "PL1",
          materials: [slides],
          hide: ["State of GPT"],
          titles: { v1: "Lecture one" },
        },
        "a.md",
      ),
    ).toEqual([
      {
        id: "fall-2026",
        term: "Fall 2026",
        url: "https://a.edu",
        playlist: "PL1",
        playlistOrder: "published",
        materials: [slides],
        people: ["Song Han"],
        hide: ["State of GPT"],
        titles: { v1: "Lecture one" },
      },
    ]);
  });

  it("keeps an entry with no term working", () => {
    const [only] = normaliseEditions({ ...base, url: "https://a.edu" }, "a.md");
    expect(only).toMatchObject({ id: "default", term: undefined });
  });

  it("keeps the order and falls back to the course's people", () => {
    const editions = normaliseEditions(
      {
        ...base,
        editions: [
          edition("Fall 2026"),
          edition("Fall 2024", { people: ["Someone Else"] }),
        ],
      },
      "a.md",
    );
    expect(editions.map((e) => [e.id, e.people])).toEqual([
      ["fall-2026", ["Song Han"]],
      ["fall-2024", ["Someone Else"]],
    ]);
  });

  it("throws on top-level edition fields next to editions", () => {
    for (const extra of [
      { playlist: "PL1" },
      { hide: ["Zoom"] },
      { titles: { v1: "A title" } },
    ]) {
      expect(() =>
        normaliseEditions(
          { ...base, ...extra, editions: [edition("Fall 2026")] },
          "a.md",
        ),
      ).toThrow(/belong in an edition/);
    }
  });

  it("throws on two editions with the same term", () => {
    expect(() =>
      normaliseEditions(
        { ...base, editions: [edition("Fall 2024"), edition("fall 2024")] },
        "a.md",
      ),
    ).toThrow(/needs its own term/);
  });

  it("throws without a url or editions", () => {
    expect(() => normaliseEditions(base, "a.md")).toThrow(/url or editions/);
  });
});

describe("selectEdition", () => {
  const editions = [
    { id: "fall-2026", playable: true },
    { id: "fall-2024", playable: true },
    { id: "fall-2019", playable: false },
  ];

  it("picks the edition ?term names", () => {
    expect(selectEdition(editions, "fall-2024").id).toBe("fall-2024");
  });

  it("falls back to the first for no term, an unknown one or a link-out", () => {
    expect(selectEdition(editions, null).id).toBe("fall-2026");
    expect(selectEdition(editions, "spring-2001").id).toBe("fall-2026");
    expect(selectEdition(editions, "fall-2019").id).toBe("fall-2026");
  });

  it("falls back to the first playable edition when the newest links out", () => {
    const linkFirst = [
      { id: "fall-2026", playable: false },
      { id: "fall-2024", playable: true },
    ];
    expect(selectEdition(linkFirst, null).id).toBe("fall-2024");
  });
});

describe("progressElsewhere", () => {
  const editions = [
    { id: "fall-2026", lectureIds: ["a1", "a2"] },
    { id: "fall-2024", lectureIds: ["b1", "b2", "b3"] },
  ];

  it("points to the edition of the last lecture played", () => {
    const found = progressElsewhere(editions, "fall-2026", {
      lastVideo: "b2",
      done: new Set(["a1", "b1", "b2"]),
    });
    expect(found?.edition.id).toBe("fall-2024");
    expect(found?.watched).toBe(2);
  });

  it("stays quiet when the last lecture played is on screen", () => {
    const done = new Set(["b1"]);
    expect(
      progressElsewhere(editions, "fall-2024", { lastVideo: "b1", done }),
    ).toBeNull();
  });

  it("falls back to ticks when nothing in the course was played", () => {
    const done = new Set(["b1", "b3"]);
    for (const lastVideo of [null, "gone"]) {
      const found = progressElsewhere(editions, "fall-2026", {
        lastVideo,
        done,
      });
      expect(found?.edition.id).toBe("fall-2024");
      expect(found?.watched).toBe(2);
    }
    // Ticks in the edition on screen win.
    expect(
      progressElsewhere(editions, "fall-2026", {
        lastVideo: null,
        done: new Set(["a1", "b1", "b3"]),
      }),
    ).toBeNull();
    expect(
      progressElsewhere(editions, "fall-2026", {
        lastVideo: null,
        done: new Set(),
      }),
    ).toBeNull();
  });
});

describe("earlierLine", () => {
  it("shows years when every term is the same season", () => {
    expect(earlierLine(["Fall 2026", "Fall 2024", "Fall 2023"])).toBe(
      "Earlier: 2024, 2023",
    );
  });

  it("keeps whole terms when they differ", () => {
    expect(earlierLine(["Spring 2026", "Fall 2024"])).toBe(
      "Earlier: Fall 2024",
    );
  });

  it("names two and counts the rest", () => {
    expect(earlierLine(["V5", "V4", "V3", "V2", "V1"])).toBe(
      "Earlier: V4, V3 and 2 more",
    );
  });

  it("is empty for a single edition", () => {
    expect(earlierLine(["Fall 2026"])).toBeNull();
    expect(earlierLine([undefined])).toBeNull();
  });
});

describe("keepVideo", () => {
  it("drops videos whose title has a hidden word, ignoring case", () => {
    const hide = ["Zoom"];
    expect(
      keepVideo("Lecture 1 - Introduction (MIT 6.5940, Fall 2024)", hide),
    ).toBe(true);
    expect(
      keepVideo("Lecture 1 - Introduction (Fall 2024, zoom recording)", hide),
    ).toBe(false);
    expect(keepVideo("Anything", [])).toBe(true);
  });
});

describe("dropSeriesPrefix", () => {
  it("drops a leading series segment from an unnumbered video", () => {
    expect(
      dropSeriesPrefix("EfficientML.ai 2024 | Introduction to SVDQuant", null),
    ).toBe("Introduction to SVDQuant");
  });

  it("leaves plain and numbered titles alone", () => {
    expect(dropSeriesPrefix("Knowledge Distillation", null)).toBe(
      "Knowledge Distillation",
    );
    expect(dropSeriesPrefix("A | ", null)).toBe("A | ");
    expect(dropSeriesPrefix("Part 2 | Attention", 4)).toBe(
      "Part 2 | Attention",
    );
  });
});

describe("byNumber", () => {
  it("sorts by lecture number, unnumbered last, ties in order", () => {
    const sorted = byNumber([
      { id: "l22", number: 22 },
      { id: "x", number: null },
      { id: "l21", number: 21 },
      { id: "l1z", number: 1 },
      { id: "l1", number: 1 },
    ]);
    expect(sorted.map((l) => l.id)).toEqual(["l1z", "l1", "l21", "l22", "x"]);
  });
});
