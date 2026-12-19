import { describe, expect, it } from "vitest";
import { ENVS, toRotate } from "@/components/mdx/security/field-guide-data";

describe("What to rotate when Sam leaves", () => {
  it("rotates every environment when the team pasted .env files around", () => {
    expect(toRotate("pasted")).toEqual(ENVS);
  });

  it("with a secrets manager, rotates only what Sam could read, so prod stays", () => {
    expect(toRotate("manager")).toEqual(["dev", "staging"]);
  });
});
