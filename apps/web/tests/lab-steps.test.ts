import { expect, test } from "vitest";
import { labs } from "@/components/learn/labs";
import { lab } from "@/components/learn/robotics";

test("the menu's list of lessons is the lab's own, in order", () => {
  expect(labs[0].lessons).toEqual(lab.steps.map((s) => s.id));
});

test("no lesson's name gives away its answer", () => {
  const motor = lab.steps.find((s) => s.id === "motor");
  expect(motor?.answer).toContain("driver");
  expect(`${motor?.name} ${motor?.question} ${motor?.given}`).not.toMatch(
    /driver/i,
  );
});
