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

/** The round a stored answer stands for, so a returning learner sees where they left off. */
export function roundFromStored(
  stored: ItemProgress | undefined,
  answer: number,
  choices: number,
): QuizRound {
  const picked = stored?.answer === undefined ? NaN : Number(stored.answer);
  if (!stored || !Number.isInteger(picked) || picked < 0 || picked >= choices)
    return freshRound;
  if (stored.state === "correct" && picked === answer)
    return { phase: "done", picked, missed: [] };
  if (stored.state !== "wrong") return freshRound;
  const shown = stored.revealed || triesFor(choices) === 1;
  return { phase: shown ? "done" : "retry", picked, missed: [picked] };
}
