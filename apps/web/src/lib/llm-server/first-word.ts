import { firstWord, type Run, run } from "./run";
import { LETTER_LONG, LETTER_SHORT, words } from "./texts";

export type Round = {
  id: string;
  /** Tokens in the message. */
  read: number;
  answer: string;
  /** What changed since the round before. */
  change: string;
};

export const ROUNDS: Round[] = [
  {
    id: "short",
    read: 500,
    answer: LETTER_SHORT,
    change:
      "A one-page letter from school (about 375 words, which is 500 tokens) and a short answer.",
  },
  {
    id: "long-message",
    read: 1500,
    answer: LETTER_SHORT,
    change: "Now the letter is three pages. The answer is as short as before.",
  },
  {
    id: "long-answer",
    read: 500,
    answer: LETTER_LONG,
    change: "One page again, but the answer is three times as long.",
  },
];

/** The time line's length, in ms; every round fits. */
export const SPAN = 6000;

export const serve = (round: Round): Run =>
  run([{ id: "you", read: round.read, write: words(round.answer).length }], {
    seats: 1,
    door: "open",
    piece: Number.POSITIVE_INFINITY,
  });

/** "Close" is within a quarter of the real wait, and never tighter than 0.3 s. */
export function judge(round: Round, guess: number) {
  const actual = firstWord(serve(round).people[0]);
  const off = guess - actual;
  const close = Math.abs(off) <= Math.max(300, actual / 4);
  return { actual, off, close };
}
