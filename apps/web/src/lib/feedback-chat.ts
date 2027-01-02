/**
 * What the chat says first. It continues from what the visitor just clicked
 * (an answer at the end of a lesson, a note); without one it goes by the page.
 */
import { RATINGS } from "@/components/learn/rating";
import {
  BLOG_REASON,
  contextTopic,
  COURSE_REASON,
  LESSON_REASON,
  type Reason,
} from "@/lib/feedback-topics";

export type Thread = {
  /** The line they clicked or answered. */
  hello: string;
  /** Their answer, in their bubble. */
  said?: string;
  followUp?: string;
};

/** The thread for a link's `data-chat-from`: "numbers", or an answer such as "lesson:not-quite". */
export function threadFrom(
  value: string | undefined,
): (Thread & { topic: Reason }) | null {
  if (value === "numbers")
    return {
      hello: "How fast was it on your machine?",
      followUp:
        "Paste what compare.py printed, and tell me which machine you ran it on.",
      topic: LESSON_REASON,
    };
  const [question, answer] = value?.split(":") ?? [];
  if (question !== "lesson" && question !== "course") return null;
  const { text, topic, choices } = RATINGS[question];
  const choice = choices.find((c) => c.value === answer);
  return choice
    ? { hello: text, said: choice.label, followUp: choice.chat, topic }
    : null;
}

const GREETINGS: Partial<Record<Reason, string>> = {
  [LESSON_REASON]: "Hey 👋 Anything about this lesson, or something else?",
  [COURSE_REASON]: "Hey 👋 Anything about this course, or something else?",
  [BLOG_REASON]: "Hey 👋 Anything about this post, or something else?",
};

export function greeting(pathname: string): string {
  const topic = contextTopic(pathname);
  return (topic && GREETINGS[topic]) ?? "Hey 👋 What brought you by today?";
}

const FOLLOW_UPS: Record<Reason, string> = {
  "Site feedback": "What works, and what doesn't? Bugs are welcome too.",
  "Hiring / collab": "Great! Tell me a bit about the role or project.",
  "Your work / OSS": "Nice. Which project, and what's on your mind?",
  [BLOG_REASON]: "Which post? Questions and corrections are both welcome.",
  "Just curious": "Happy you're here. Ask me anything.",
  [LESSON_REASON]:
    "Something wrong or unclear? Tell me what you did and what you saw.",
  [COURSE_REASON]: "Something wrong or missing? A broken video or link?",
};

/** The reply once a topic is picked. */
export function followUp(topic: Reason, pathname: string): string {
  // On the post itself, "which post?" is already answered.
  if (topic === BLOG_REASON && contextTopic(pathname) === BLOG_REASON)
    return "Questions and corrections are both welcome.";
  return FOLLOW_UPS[topic];
}

/** The topic line in the email: the topic, their answer, and the page it is about. */
export function emailTopic(
  topic: Reason | "",
  thread: Thread | null,
  pathname: string,
): string {
  const about = topic && topic === contextTopic(pathname);
  const answer = thread?.said ? ` (${thread.hello} ${thread.said})` : "";
  return `${topic}${answer}${about || answer ? `: ${pathname}` : ""}`;
}
