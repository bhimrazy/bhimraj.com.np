import type { CheckFailure } from "@/components/learn/run-view";
import type { NudgeTrigger } from "@/lib/feedback-nudge";
import { capturePosthog } from "@/lib/posthog-client";

/**
 * Named events worth capturing explicitly — everything else (pageviews,
 * outbound clicks, web vitals) is left to PostHog autocapture. Keep this map
 * small: only events that autocapture can't reconstruct belong here.
 */
type EventProps = {
  /** The launcher's note showed; `nth`: its place in the visit (1 or 2). */
  feedback_nudged: { trigger: NudgeTrigger; nth: number };
  /** From a note, `trigger` and `nth` say which one. */
  feedback_opened: {
    from: "launcher" | "nudge" | "link";
    trigger?: NudgeTrigger;
    nth?: number;
  };
  feedback_dismissed: {
    from: "nudge" | "panel";
    trigger?: NudgeTrigger;
    nth?: number;
  };
  feedback_submitted: { reason: string | null; has_email: boolean };
  /** A message didn't send: the bot check, our API's answer, or no answer. */
  feedback_failed: { at: "check" | "server" | "network"; status?: number };
  newsletter_submitted: { result: "success" | "error" };
  code_copied: { slug: string };
  blog_link_copied: { slug: string };
  resource_opened: { slug: string; kind: string };
  /** Course pages; `course` is the resource slug, `video` the YouTube ID. */
  course_started: { course: string };
  lecture_played: {
    course: string;
    video: string;
    index: number;
    /** False when the lecture opened on YouTube instead. */
    embedded: boolean;
  };
  lecture_completed: { course: string; video: string };
  /** `items`: lessons and answers from the site's own courses. */
  progress_exported: { lectures: number; items: number };
  progress_imported: { lectures: number; items: number };
  progress_reset: { course: string };
  /** The site's own courses; `course` is e.g. "learn/rust", `lesson` the slug. */
  lesson_started: { course: string; lesson: string };
  lesson_completed: { course: string; lesson: string };
  /** The one-tap question at the end of a lesson; choices are in rating.ts. */
  course_rated: {
    course: string;
    lesson: string;
    question: "lesson" | "course";
    answer: string;
  };
  /**
   * First try at a question, prediction or exercise, and an exercise's first
   * pass. `revealed`: the answer was shown without a guess, or the solution
   * before the pass. Never the learner's text.
   */
  course_answer: {
    course: string;
    item: string;
    kind: "quiz" | "predict" | "exercise";
    correct: boolean;
    /** Exercises: checks so far, this one included, and why it didn't pass. */
    checks?: number;
    failure?: CheckFailure;
    hints?: number;
    revealed?: boolean;
  };
  /**
   * An exercise's solution was opened for the first time: where learners get
   * stuck, including those who never pass. `checks` and `hints`: used before.
   */
  solution_shown: {
    course: string;
    item: string;
    checks: number;
    hints: number;
    passed: boolean;
  };
  /**
   * A run the Rust Playground failed (network, timeout, rate limit, error
   * status), not the learner's code. Never the code or its output.
   */
  playground_failed: {
    course: string;
    lesson: string;
    reason: "network" | "timeout" | "rate-limited" | "server";
  };
  /** The robotics lab didn't open: no WebGL, or its code failed to load or start. */
  lab_failed: { lab: string; reason: "unsupported" | "failed" };
  /** Debounced; `query` is trimmed, lowercased and capped at 60 chars. */
  resources_filtered: {
    kind: string | null;
    topic: string | null;
    year: number | null;
    query: string | null;
    results: number;
  };
};

/** Typed posthog.capture; events before PostHog loads are queued (max 50). */
export function capture<K extends keyof EventProps>(
  ...args: EventProps[K] extends undefined
    ? [event: K]
    : [event: K, props: EventProps[K]]
): void {
  const [event, props] = args;
  capturePosthog(event, props);
}
