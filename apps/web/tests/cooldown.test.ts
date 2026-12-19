import { describe, expect, it } from "vitest";
import {
  INCIDENTS,
  isBlocked,
} from "@/components/mdx/security/field-guide-data";

const incident = (name: string) => {
  const found = INCIDENTS.find((i) => i.name === name);
  if (!found) throw new Error(`No incident ${name}`);
  return found;
};

describe("A package cooldown against real malicious releases", () => {
  it("skips a release that was pulled before the cooldown ended", () => {
    expect(isBlocked(incident("axios"), 3)).toBe(true);
  });

  it("lets a release through when it stayed up exactly as long as the cooldown", () => {
    // tj-actions stayed up 3 days, so a 3-day cooldown installs it.
    expect(isBlocked(incident("tj-actions"), 3)).toBe(false);
    expect(isBlocked(incident("tj-actions"), 7)).toBe(true);
  });

  it("blocks nothing with no cooldown", () => {
    expect(INCIDENTS.some((i) => isBlocked(i, 0))).toBe(false);
  });
});
