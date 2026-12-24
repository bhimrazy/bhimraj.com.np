import { stepMs } from "./cost";

/** One person's request, in tokens. */
export type Request = {
  id: string;
  /** Tokens the server must read before the first word. */
  read: number;
  /** Words to write; one token each here. */
  write: number;
  /** When it arrives, in ms. */
  at?: number;
};

export type Policy = {
  /** How many people the model works for at once. */
  seats: number;
  /**
   * `open`: a free seat is filled before the next step.
   * `shut`: new people wait until every seat is empty.
   */
  door: "open" | "shut";
  /** Most prompt tokens read in one step. */
  piece: number;
};

/** One pass through the model. `read` and `write` are tokens per person. */
type Step = {
  from: number;
  to: number;
  work: { id: string; seat: number; read: number; write: number }[];
};

export type Person = {
  id: string;
  seat: number;
  arrived: number;
  /** When each word appeared. */
  words: number[];
};

export type Run = { steps: Step[]; people: Person[]; end: number };

type Active = Request & {
  seat: number;
  /** Place in the order people sat down. */
  turn: number;
  left: number;
  wrote: number;
};

/**
 * Runs the server until everyone is served. Each step writes the next word
 * for everyone who has been read, and spends up to `piece` tokens reading
 * for those who haven't, first come first served. The step that finishes a
 * prompt also gives its first word.
 */
export function run(requests: Request[], policy: Policy): Run {
  const queue = requests
    .map((r) => ({ ...r, at: r.at ?? 0 }))
    .sort((a, b) => a.at - b.at);
  const people = new Map<string, Person>();
  const seats: (Active | null)[] = new Array(Math.max(1, policy.seats)).fill(
    null,
  );
  const piece = Math.max(1, policy.piece);
  const steps: Step[] = [];
  let now = 0;

  const seatPeople = () => {
    if (policy.door === "shut" && seats.some(Boolean)) return;
    for (let seat = 0; seat < seats.length; seat++) {
      if (seats[seat] || !queue[0] || queue[0].at > now) continue;
      const next = queue.shift();
      if (!next) return;
      seats[seat] = {
        ...next,
        seat,
        turn: people.size,
        left: next.read,
        wrote: 0,
      };
      people.set(next.id, {
        id: next.id,
        seat,
        arrived: next.at,
        words: [],
      });
    }
  };

  while (queue.length > 0 || seats.some(Boolean)) {
    seatPeople();
    const active = seats
      .filter((s): s is Active => s !== null)
      .sort((a, b) => a.turn - b.turn);
    if (active.length === 0) {
      now = queue[0].at;
      continue;
    }
    let budget = piece;
    const work: Step["work"] = [];
    for (const a of active) {
      if (a.left === 0) {
        work.push({ id: a.id, seat: a.seat, read: 0, write: 1 });
        continue;
      }
      const read = Math.min(a.left, budget);
      budget -= read;
      if (read > 0) work.push({ id: a.id, seat: a.seat, read, write: 0 });
    }
    const tokens = work.reduce((n, w) => n + w.read + w.write, 0);
    const step = { from: now, to: now + stepMs(tokens), work };
    steps.push(step);
    now = step.to;

    for (const w of work) {
      const a = seats[w.seat];
      if (!a) continue;
      a.left -= w.read;
      if (a.left > 0) continue;
      people.get(a.id)?.words.push(now);
      a.wrote++;
      if (a.wrote >= a.write) seats[w.seat] = null;
    }
  }
  return {
    steps,
    people: requests.map((r) => people.get(r.id) as Person),
    end: now,
  };
}

/** How long a person waited for their first word. */
export const firstWord = (p: Person) => p.words[0] - p.arrived;

/** The longest pause between two of a person's words. */
export const longestPause = (p: Person) =>
  p.words.reduce((max, t, i) => (i ? Math.max(max, t - p.words[i - 1]) : 0), 0);

/** How many of a person's words are on screen at `now`. */
export function wordsBy(p: Person, now: number): number {
  const next = p.words.findIndex((t) => t > now);
  return next === -1 ? p.words.length : next;
}
