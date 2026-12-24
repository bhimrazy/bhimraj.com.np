import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MEASURED,
  NOTE_BYTES,
  STEP_MS,
  stepMs,
  TOKEN_MS,
} from "@/lib/llm-server/cost";
import * as firstWord from "@/lib/llm-server/first-word";
import { seconds } from "@/lib/llm-server/format";
import * as order from "@/lib/llm-server/order";
import * as pieces from "@/lib/llm-server/pieces";
import {
  longestPause,
  run,
  firstWord as wait,
  wordsBy,
} from "@/lib/llm-server/run";
import * as seats from "@/lib/llm-server/seats";

const within = (share: number, ms: number, [low, high]: readonly number[]) => {
  expect(ms).toBeGreaterThan(low * (1 - share));
  expect(ms).toBeLessThan(high * (1 + share));
};

describe("the cost of a step matches what we measured", () => {
  it.each(MEASURED.write)("writing for $people", ({ people, ms }) => {
    within(0.15, stepMs(people), [ms, ms]);
  });

  it.each(MEASURED.read)("reading $tokens tokens", ({ tokens, ms }) => {
    within(0.15, stepMs(tokens), [ms, ms]);
  });

  it.each(MEASURED.reread)("rereading $tokens tokens", ({ tokens, ms }) => {
    within(0.15, stepMs(tokens), ms);
  });

  it.each(MEASURED.pause)("a pause with pieces of $piece", ({ piece, ms }) => {
    // The measured prompt had 2,035 tokens, so the biggest piece is the whole of it.
    within(0.15, stepMs(Math.min(piece, 2035) + 1), ms);
  });

  it("keeps 147 KB of notes for each token", () => {
    expect(NOTE_BYTES).toBe(147_456);
  });
});

describe("the server", () => {
  const alone = { seats: 1, door: "open", piece: 512 } as const;

  it("gives the first word in the step that finishes the prompt", () => {
    const { people, end } = run([{ id: "a", read: 100, write: 3 }], alone);
    expect(people[0].words[0]).toBeCloseTo(stepMs(100));
    expect(end).toBeCloseTo(stepMs(100) + 2 * stepMs(1));
  });

  it("writes every word that was asked for, whatever the policy", () => {
    for (const door of ["open", "shut"] as const) {
      for (const n of [1, 3, 8]) {
        const { people } = run(seats.DOOR_ROUND.requests, {
          seats: n,
          door,
          piece: 64,
        });
        expect(people.map((p) => p.words.length)).toEqual(
          seats.DOOR_ROUND.requests.map((r) => r.write),
        );
      }
    }
  });

  it("never seats two people in one seat, or more than there are seats", () => {
    const { steps } = seats.serve(seats.DOOR_ROUND, { seats: 4, door: "open" });
    for (const s of steps) {
      const taken = s.work.map((w) => w.seat);
      expect(new Set(taken).size).toBe(taken.length);
      expect(taken.length).toBeLessThanOrEqual(4);
    }
  });

  it("spends no more than the piece on reading, and still writes for others", () => {
    const { result } = pieces.judge(128);
    const both = result.steps.filter((s) => s.work.length === 2);
    expect(both.length).toBeGreaterThan(0);
    for (const s of result.steps) {
      expect(s.work.reduce((n, w) => n + w.read, 0)).toBeLessThanOrEqual(128);
    }
  });

  it("reads for whoever sat down first when a step can't hold everyone", () => {
    const { people } = run(
      [
        { id: "a", read: 10, write: 1 },
        { id: "b", read: 10, write: 9 },
        { id: "c", read: 90, write: 1 },
        // Takes the first seat once "a" leaves, but came after "c".
        { id: "d", read: 90, write: 1 },
      ],
      { seats: 3, door: "open", piece: 30 },
    );
    expect(people[3].seat).toBe(0);
    expect(people[2].words[0]).toBeLessThan(people[3].words[0]);
  });

  it("counts the words on screen at any moment", () => {
    const [p] = run([{ id: "a", read: 10, write: 3 }], alone).people;
    expect(wordsBy(p, 0)).toBe(0);
    expect(wordsBy(p, p.words[0])).toBe(1);
    expect(wordsBy(p, 1e9)).toBe(3);
  });

  it("waits for someone who arrives later", () => {
    const { steps } = run([{ id: "a", read: 10, write: 1, at: 900 }], alone);
    expect(steps[0].from).toBe(900);
  });
});

describe("lab 1: the wait for the first word", () => {
  const actual = (id: string) => {
    const round = firstWord.ROUNDS.find((r) => r.id === id);
    if (!round) throw new Error(id);
    return firstWord.judge(round, 0).actual;
  };

  it("grows with the message and not with the answer", () => {
    expect(actual("long-message")).toBeGreaterThan(2.5 * actual("short"));
    expect(actual("long-answer")).toBe(actual("short"));
  });

  it("can't be passed by leaving the marker at the start", () => {
    for (const round of firstWord.ROUNDS) {
      expect(firstWord.judge(round, 0).close).toBe(false);
    }
  });

  it("tells the truth about how much longer the long answer is", () => {
    const [short, , long] = firstWord.ROUNDS.map(
      (r) => firstWord.serve(r).people[0].words.length,
    );
    expect(long / short).toBeGreaterThan(3);
    expect(long / short).toBeLessThan(4);
  });

  it("fits every round on the time line", () => {
    for (const round of firstWord.ROUNDS) {
      expect(firstWord.serve(round).end).toBeLessThan(firstWord.SPAN);
    }
  });
});

describe("lab 2: the order of the prompt", () => {
  it("reads everything again when the clock comes first", () => {
    const result = order.secondPrompt(order.START);
    expect(result.reused).toBe(0);
    expect(result.ok).toBe(false);
  });

  it("reads again from the first change on, even parts that are the same", () => {
    const { again, ok } = order.secondPrompt([
      "rules",
      "clock",
      "report",
      "question",
    ]);
    expect(again).toEqual(["clock", "report", "question"]);
    expect(ok).toBe(false);
  });

  it("keeps the promise only when both changing parts are last", () => {
    const ids: order.PartId[] = ["clock", "rules", "report", "question"];
    const all = (left: order.PartId[]): order.PartId[][] =>
      left.length === 0
        ? [[]]
        : left.flatMap((id) =>
            all(left.filter((x) => x !== id)).map((rest) => [id, ...rest]),
          );
    for (const o of all(ids)) {
      const last = [...o.slice(2)].sort().join();
      expect(order.secondPrompt(o).ok).toBe(last === "clock,question");
    }
  });

  it("moves a part one place and stops at the ends", () => {
    expect(order.move(order.START, "clock", 1)[1]).toBe("clock");
    expect(order.move(order.START, "clock", -1)).toEqual(order.START);
  });
});

describe("lab 3: seats and the door", () => {
  const settings = (["open", "shut"] as const).flatMap((door) =>
    seats.SEATS.map((n) => ({ seats: n, door })),
  );
  const causes = (round: seats.SeatsRound, door: "open" | "shut") =>
    seats.SEATS.map((n) => seats.judge(round, { seats: n, door }).cause);

  it("needs eight seats: fewer are too slow in all, sixteen too slow for each", () => {
    expect(causes(seats.SEATS_ROUND, "open")).toEqual([
      "few",
      "few",
      "few",
      "kept",
      "many",
    ]);
  });

  it("with mixed answers, passes only with the door open and fewer seats", () => {
    expect(causes(seats.DOOR_ROUND, "open")).toEqual([
      "few",
      "few",
      "kept",
      "arrivals",
      "many",
    ]);
    expect(causes(seats.DOOR_ROUND, "shut")).toEqual([
      "few",
      "few",
      "empty",
      "empty",
      "many",
    ]);
  });

  it("starts from settings that fail, one change away from working", () => {
    for (const round of [seats.SEATS_ROUND, seats.DOOR_ROUND]) {
      const { start } = round;
      const cause = (s: seats.Setting) => seats.judge(round, s).cause;
      expect(cause(start)).not.toBe("kept");
      expect([
        cause({ ...start, door: "open" }),
        ...seats.SEATS.map((n) => cause({ ...start, seats: n })),
      ]).toContain("kept");
    }
  });

  it("has too many seats at eight once newcomers arrive one by one", () => {
    const eight = { seats: 8, door: "open" } as const;
    expect(seats.judge(seats.SEATS_ROUND, eight).cause).toBe("kept");
    expect(seats.judge(seats.DOOR_ROUND, eight).cause).toBe("arrivals");
  });

  it("names a cause that is there, at every setting", () => {
    for (const round of [seats.SEATS_ROUND, seats.DOOR_ROUND]) {
      for (const setting of settings) {
        const { result, cause, empty, doneOk, rateOk } = seats.judge(
          round,
          setting,
        );
        const pause = Math.max(...result.people.map(longestPause));
        // Never both: the lab has no words for that.
        expect(doneOk || rateOk).toBe(true);
        if (cause === "empty") expect(empty).toBeGreaterThan(0.3);
        if (cause === "few") {
          const last = Math.max(...result.people.map((p) => p.words[0]));
          expect(last).toBeGreaterThan(round.allDone / 2);
        }
        if (cause === "arrivals") {
          expect(pause).toBeGreaterThan(stepMs(setting.seats) * 2);
        }
        if (cause === "many") expect(pause).toBeCloseTo(stepMs(setting.seats));
      }
    }
  });

  it("counts pauses in a person's speed", () => {
    const { result, rate } = seats.judge(seats.DOOR_ROUND, {
      seats: 4,
      door: "open",
    });
    expect(Math.max(...result.people.map(longestPause))).toBeGreaterThan(100);
    expect(rate).toBeLessThan(1000 / stepMs(4));
  });

  it("fits every setting on the time line", () => {
    for (const round of [seats.SEATS_ROUND, seats.DOOR_ROUND]) {
      for (const setting of settings) {
        expect(seats.serve(round, setting).end).toBeLessThan(seats.SPAN);
      }
    }
  });
});

describe("lab 4: cutting the report", () => {
  it("has sizes that keep both promises, with too big and too small around them", () => {
    const ok = pieces.PIECES.filter((p) => pieces.judge(p).ok);
    expect(ok).toEqual([128, 64]);
    const big = pieces.judge(256);
    const small = pieces.judge(32);
    expect([big.pauseOk, big.waitOk]).toEqual([false, true]);
    expect([small.pauseOk, small.waitOk]).toEqual([true, false]);
  });

  it("trades your pause against Ben's wait", () => {
    const tries = pieces.PIECES.map((p) => pieces.judge(p));
    for (let i = 1; i < tries.length; i++) {
      expect(tries[i].pause).toBeLessThan(tries[i - 1].pause);
      expect(tries[i].wait).toBeGreaterThan(tries[i - 1].wait);
    }
  });

  it("still slows you down with the best size", () => {
    const { result, slowed } = pieces.judge(128);
    expect(slowed).toBeLessThan(3);
    expect(1000 / stepMs(1)).toBeGreaterThan(20);
    expect(longestPause(result.people[0])).toBeLessThan(pieces.PAUSE_MS);
  });

  it("keeps you mid-answer the whole time Ben waits", () => {
    for (const p of pieces.PIECES) {
      const [you, ben] = pieces.serve(p).people;
      expect(you.words.at(-1)).toBeGreaterThan(ben.words[0]);
    }
  });
});

it("shares the fixed part: eight people cost far less than eight steps", () => {
  expect(stepMs(8)).toBe(STEP_MS + 8 * TOKEN_MS);
  expect(stepMs(8)).toBeLessThan(stepMs(1) * 2);
});

describe("the lessons quote the model's own numbers", () => {
  const lesson = (slug: string) =>
    readFileSync(
      new URL(`../src/content/courses/llm-server/${slug}.mdx`, import.meta.url),
      "utf8",
    );

  it("in the first lesson", () => {
    const text = lesson("first-word");
    expect(text).toContain(
      `about ${seconds(stepMs(500)).replace("\u00a0", " ")}`,
    );
    expect(text).toContain(`${Math.round(1000 / stepMs(1))} words a second`);
  });

  it("in both tables of people in a step", () => {
    const text = lesson("share-a-step");
    for (const n of [1, 4, 8, 16]) {
      const each = 1000 / stepMs(n);
      const measured = MEASURED.write.find((w) => w.people === n)?.ms ?? 0;
      expect(text).toContain(
        `| ${n} | ${each.toFixed(1)} | ${Math.round(each * n)} |`,
      );
      expect(text).toContain(
        `| ${n} | ${Math.round(stepMs(n))} ms | ${Math.round(measured)} ms |`,
      );
    }
    // "One and a half times as long as a step for one."
    expect(stepMs(8) / stepMs(1)).toBeCloseTo(1.5, 1);
  });

  it("for how slowly your answer comes while the report is read", () => {
    const { slowed } = pieces.judge(2048 / 16);
    expect(lesson("cut-the-long-prompt")).toContain(
      `slowed to ${slowed.toFixed(1)} words a second`,
    );
  });

  it("for what a 20-token question adds to a step", () => {
    expect(lesson("share-a-step")).toContain(
      `adds ${Math.round(20 * TOKEN_MS)} ms to the step`,
    );
  });

  it("for the memory one chat's notes take", () => {
    const tokens = Object.values(order.PARTS).reduce((n, p) => n + p.tokens, 0);
    expect(lesson("reuse-the-notes")).toContain(
      `${Math.round((tokens * NOTE_BYTES) / 1e6)} MB`,
    );
  });

  // The lessons' own Python prints these; scripts/check-rust.ts runs it.
  it("in the Python lessons, for the rounds the labs play", () => {
    const text = lesson("fill-the-seats");
    const done = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
    for (const n of seats.SEATS) {
      const { end } = seats.serve(seats.SEATS_ROUND, {
        seats: n,
        door: "open",
      });
      expect(text).toContain(`${n} seats: ${done(end).padStart(7)}`);
    }
    for (const door of ["shut", "open"] as const) {
      const { end } = seats.serve(seats.DOOR_ROUND, { seats: 4, door });
      expect(text).toContain(`All 16 done after ${done(end)}`);
    }
    for (const size of [2048, 512, 128, 64, 32]) {
      const [ana, ben] = pieces.serve(size).people;
      expect(lesson("read-in-pieces")).toMatch(
        new RegExp(
          `^ *${size} +${done(longestPause(ana))} +${done(wait(ben))}$`,
          "m",
        ),
      );
    }
  });
});
