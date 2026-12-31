/**
 * The one-tap question at the end of a lesson. A stage's last lesson asks
 * about the course instead. Each is asked once per browser.
 */

import type { Reason } from "@/lib/feedback-topics";

export type RatingQuestion = "lesson" | "course";

type Choice = {
  value: string;
  label: string;
  /** On the page after the tap; a poor answer asks what to change. */
  reply: string;
  /** The chat's reply, when they go on to write. */
  chat: string;
};

const ADD = "Thanks! Anything to add?";

export const RATINGS: Record<
  RatingQuestion,
  { text: string; topic: Reason; choices: Choice[] }
> = {
  lesson: {
    text: "Was this lesson clear?",
    topic: "This lesson",
    choices: [
      {
        value: "yes",
        label: "Yes",
        reply: ADD,
        chat: "Glad to hear it! What would you add or change?",
      },
      {
        value: "not-quite",
        label: "Not quite",
        reply: "Thanks, that helps. What was unclear?",
        chat: "Thanks for saying so. Which part was unclear?",
      },
    ],
  },
  course: {
    text: "How is the course so far?",
    topic: "This course",
    choices: [
      {
        value: "good",
        label: "Good",
        reply: ADD,
        chat: "Glad you like it! What would you add or change?",
      },
      {
        value: "okay",
        label: "Okay",
        reply: "Thanks, that helps. What would make it better?",
        chat: "Thanks for being honest. What would make it better?",
      },
      {
        value: "not-great",
        label: "Not great",
        reply: "Thanks, that helps. What would make it better?",
        chat: "Thanks for being honest. What would make it better?",
      },
    ],
  },
};

const KEY = "learn_rated_v1";

function ratedLessons(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return []; // Storage off or unreadable: ask.
  }
}

export const isRated = (course: string, lesson: string) =>
  ratedLessons().includes(`${course}/${lesson}`);

/** Only that it was answered; the answer goes to analytics. */
export function rememberRated(course: string, lesson: string) {
  if (isRated(course, lesson)) return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([...ratedLessons(), `${course}/${lesson}`]),
    );
  } catch {
    // Asked again on the next visit.
  }
}
