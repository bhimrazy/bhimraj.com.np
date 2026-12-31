/**
 * The one-tap question at the end of a lesson. A stage's last lesson asks
 * about the course instead. Each is asked once per browser.
 */

export type RatingQuestion = "lesson" | "course";

type Choice = {
  value: string;
  label: string;
  /** What to say next; a poor answer asks what to change. */
  reply: string;
};

const ADD = "Thanks! Anything to add?";

export const RATINGS: Record<
  RatingQuestion,
  { text: string; topic: string; choices: Choice[] }
> = {
  lesson: {
    text: "Was this lesson clear?",
    topic: "This lesson",
    choices: [
      { value: "yes", label: "Yes", reply: ADD },
      {
        value: "not-quite",
        label: "Not quite",
        reply: "Thanks, that helps. What was unclear?",
      },
    ],
  },
  course: {
    text: "How is the course so far?",
    topic: "This course",
    choices: [
      { value: "good", label: "Good", reply: ADD },
      {
        value: "okay",
        label: "Okay",
        reply: "Thanks, that helps. What would make it better?",
      },
      {
        value: "not-great",
        label: "Not great",
        reply: "Thanks, that helps. What would make it better?",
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
