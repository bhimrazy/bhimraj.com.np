import { BEN_MS } from "@/lib/llm-server/pieces";
import { DOOR_ROUND, RATE, SEATS_ROUND } from "@/lib/llm-server/seats";

/**
 * Each lab's name and task in plain text. Kept apart from the components so
 * "Copy as Markdown" can use them without React.
 */
export const LABS = {
  FirstWordLab: {
    title: "Guess the wait",
    task: "Guess when the first word of an answer appears, for a short message, a message three times as long, and a longer answer.",
  },
  OrderLab: {
    title: "Order the prompt",
    task: "Put the four parts of a prompt (clock, rules, report, question) in an order that lets the server start answering the next question within half a second.",
  },
  SeatsLab: {
    title: "Seat sixteen people",
    task: `Sixteen people ask at once. Choose how many of them the model writes for in each step (1, 2, 4, 8 or 16), so that everyone is done within ${SEATS_ROUND.allDone / 1000} seconds and gets at least ${RATE} words a second. Then short and long answers are mixed, everyone has to be done within ${DOOR_ROUND.allDone / 1000} seconds, and you also choose whether a free seat is filled at once or only when the whole group is done.`,
  },
  PiecesLab: {
    title: "Cut the report",
    task: `Ben pastes a 2,048-token report while you are reading an answer. Cut it into pieces so that your answer never stops for more than half a second and Ben still gets his first word within ${BEN_MS / 1000} seconds.`,
  },
} as const;

export const isLab = (name: string): name is keyof typeof LABS =>
  Object.hasOwn(LABS, name);
