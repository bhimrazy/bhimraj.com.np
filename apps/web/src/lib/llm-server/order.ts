import { stepMs } from "./cost";

export type PartId = "clock" | "rules" | "report" | "question";

export type Part = {
  id: PartId;
  name: string;
  tokens: number;
  /** Different in every prompt. */
  changes: boolean;
};

export const PARTS: Record<PartId, Part> = {
  clock: { id: "clock", name: "Clock", tokens: 10, changes: true },
  rules: { id: "rules", name: "Rules", tokens: 300, changes: false },
  report: { id: "report", name: "Report", tokens: 1200, changes: false },
  question: { id: "question", name: "Question", tokens: 20, changes: true },
};

/** Clock first: the order many apps start with. */
export const START: PartId[] = ["clock", "rules", "report", "question"];

/** The promise: the second answer's first word within half a second. */
const PROMISE_MS = 500;

/**
 * The second prompt, sent in the same order as the first. Notes for a token
 * depend on everything before it, so they hold only up to the first part
 * that changed.
 */
export function secondPrompt(order: PartId[]) {
  const first = order.findIndex((id) => PARTS[id].changes);
  const kept = first === -1 ? order : order.slice(0, first);
  const again = order.slice(kept.length);
  const sum = (ids: PartId[]) => ids.reduce((n, id) => n + PARTS[id].tokens, 0);
  const read = sum(again);
  const ms = stepMs(read);
  return { kept, again, reused: sum(kept), read, ms, ok: ms <= PROMISE_MS };
}

export function move(order: PartId[], id: PartId, by: -1 | 1): PartId[] {
  const from = order.indexOf(id);
  const to = from + by;
  if (to < 0 || to >= order.length) return order;
  const next = [...order];
  next[from] = order[to];
  next[to] = id;
  return next;
}
