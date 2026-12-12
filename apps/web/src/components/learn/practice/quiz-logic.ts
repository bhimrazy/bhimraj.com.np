import type { ItemProgress } from "@/components/resources/learning-db";

/**
 * open: choosing. retry: one wrong answer, one more try before the answer
 * shows. done: right, or the answer shown.
 */
export type QuizRound = {
  phase: "open" | "retry" | "done";
  /** The radio currently selected. */
  picked: number | null;
  /** Wrong choices tried this round. */
  missed: number[];
};

export const freshRound: QuizRound = {
  phase: "open",
  picked: null,
  missed: [],
};

/**
 * Two-choice questions (does it compile?) show the answer after one miss;
 * a retry there is a coin flip, not recall.
 */
const triesFor = (choices: number) => (choices > 2 ? 2 : 1);

export function checkAnswer(
  round: QuizRound,
  answer: number,
  choices: number,
): QuizRound {
  if (round.picked === null) return round;
  if (round.picked === answer) return { ...round, phase: "done" };
  const missed = [...round.missed, round.picked];
  return {
    phase: missed.length >= triesFor(choices) ? "done" : "retry",
    picked: round.picked,
    missed,
  };
}

/**
 * The round as the item's `answer` string. The round lives here rather than
 * in `revealed`, which `mergeItem` keeps once set, so "Answer again" (an
 * empty answer) really starts over after a reload.
 */
export function encodeRound(round: QuizRound): string {
  if (round.phase === "open") return "";
  return JSON.stringify({
    picked: round.picked,
    missed: round.missed,
    shown: round.phase === "done",
  });
}

const isChoice = (n: unknown, choices: number): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < choices;

/** The round a stored answer stands for, so a returning learner sees where they left off. */
export function roundFromStored(
  stored: ItemProgress | undefined,
  answer: number,
  choices: number,
): QuizRound {
  if (stored?.kind !== "quiz" || !stored.answer) return freshRound;
  let saved: { picked?: unknown; missed?: unknown; shown?: unknown };
  try {
    const value: unknown = JSON.parse(stored.answer);
    // A bare index: the format before rounds were stored.
    saved =
      typeof value === "number"
        ? { picked: value, missed: [], shown: stored.revealed }
        : ((value ?? {}) as typeof saved);
  } catch {
    return freshRound;
  }
  const { picked } = saved;
  if (!isChoice(picked, choices)) return freshRound;
  const missed = Array.isArray(saved.missed)
    ? saved.missed.filter(
        (n): n is number => isChoice(n, choices) && n !== answer,
      )
    : [];
  if (picked === answer) return { phase: "done", picked, missed };
  if (!missed.includes(picked)) missed.push(picked);
  const shown = saved.shown === true || missed.length >= triesFor(choices);
  return { phase: shown ? "done" : "retry", picked, missed };
}
