import { describe, expect, it } from "vitest";
import {
  pathVideo,
  resolveSteps,
  stepName,
} from "@/components/resources/paths";
import { flattenStages, groupByStage } from "@/components/resources/stages";

describe("resolveSteps", () => {
  const bySlug = new Map([
    ["a", { title: "A" }],
    ["b", { title: "B" }],
  ]);

  it("keeps the order the path lists", () => {
    const steps = resolveSteps(
      {
        slug: "p",
        steps: [
          { resource: "b", why: "first" },
          { resource: "a", why: "second" },
        ],
      },
      bySlug,
    );
    expect(steps.map((s) => [s.resource.title, s.why])).toEqual([
      ["B", "first"],
      ["A", "second"],
    ]);
  });

  it("throws on a slug with no resource", () => {
    expect(() =>
      resolveSteps(
        {
          slug: "p",
          steps: [
            { resource: "a", why: "" },
            { resource: "typo", why: "" },
          ],
        },
        bySlug,
      ),
    ).toThrow(/"typo"/);
  });

  it("throws on a step listed twice", () => {
    expect(() =>
      resolveSteps(
        {
          slug: "p",
          steps: [
            { resource: "a", why: "" },
            { resource: "a", why: "" },
          ],
        },
        bySlug,
      ),
    ).toThrow(/twice/);
  });
});

describe("stages", () => {
  const step = (resource: string) => ({ resource, why: "" });
  const stages = [
    { title: "One", goal: "g1", steps: [step("a"), step("b")] },
    { title: "Two", goal: "g2", steps: [step("c")] },
  ];

  it("flattens stages into one numbered list and keeps each stage's size", () => {
    const flat = flattenStages({ slug: "p", steps: [], stages });
    expect(flat.steps.map((s) => s.resource)).toEqual(["a", "b", "c"]);
    expect(flat.stages).toEqual([
      { title: "One", goal: "g1", size: 2 },
      { title: "Two", goal: "g2", size: 1 },
    ]);
  });

  it("leaves a path without stages as it is", () => {
    const flat = flattenStages({
      slug: "p",
      steps: [step("a"), step("b")],
      stages: [],
    });
    expect(flat).toEqual({ steps: [step("a"), step("b")], stages: [] });
  });

  it("refuses a path with both steps and stages, or under two steps", () => {
    expect(() =>
      flattenStages({ slug: "p", steps: [step("x")], stages }),
    ).toThrow(/both/);
    expect(() =>
      flattenStages({ slug: "p", steps: [step("x")], stages: [] }),
    ).toThrow(/two steps/);
  });

  it("splits steps back into stages, numbering on from the stage before", () => {
    const { stages: sized } = flattenStages({ slug: "p", steps: [], stages });
    const groups = groupByStage(["a", "b", "c"], sized);
    expect(groups.map((g) => [g.stage?.title, g.first, g.steps])).toEqual([
      ["One", 1, ["a", "b"]],
      ["Two", 3, ["c"]],
    ]);
  });

  it("treats a path without stages as one untitled group", () => {
    expect(groupByStage(["a", "b"], [])).toEqual([
      { stage: null, first: 1, steps: ["a", "b"] },
    ]);
  });
});

describe("pathVideo", () => {
  it("adds synced lecture time and counts the steps without any", () => {
    expect(
      pathVideo([{ totalSec: 3600 }, { totalSec: 0 }, { totalSec: 1800 }]),
    ).toEqual({ totalSec: 5400, untimed: 1 });
  });
});

describe("stepName", () => {
  it("prefers a set cover word, then a course code, then the title", () => {
    expect(stepName({ title: "Designing robust APIs", cover: "Stripe" })).toBe(
      "Stripe",
    );
    expect(stepName({ title: "CME 295: Transformers & LLMs" })).toBe("CME 295");
    expect(stepName({ title: "How always-on agents work" })).toBe(
      "How always-on agents work",
    );
  });
});
