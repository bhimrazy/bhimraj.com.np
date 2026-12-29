import type { V3 } from "../geo";

/** Where a wire can end: a point on the part, the way the wire leaves it, and how it's held. */
export type Pin = {
  at: V3;
  dir: V3;
  hold: "hole" | "header" | "screw" | "tab";
};
export type Pins = Record<string, Pin>;
