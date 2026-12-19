export const LESSON_REASON = "This lesson";
export const COURSE_REASON = "This course";

// Order sets the chip wrap at the panel's width: 2 + 3 on most pages, 2 + 2 + 2
// with a page topic, so no row ends on a single chip.
export const GENERAL_REASONS = [
  "Hiring / collab",
  "Your work / OSS",
  "Site feedback",
  "A blog post",
  "Just curious",
] as const;

const REASONS = [LESSON_REASON, COURSE_REASON, ...GENERAL_REASONS] as const;
export type Reason = (typeof REASONS)[number];

export const isReason = (value: string | undefined): value is Reason =>
  REASONS.includes(value as Reason);

/** The page-specific topic: a lesson, or a course page (not the /resources index). */
export function contextTopic(
  pathname: string,
): typeof LESSON_REASON | typeof COURSE_REASON | null {
  if (/^\/learn\/[^/]+\/[^/]+\/?$/.test(pathname)) return LESSON_REASON;
  if (/^\/resources\/[^/]+\/?$/.test(pathname)) return COURSE_REASON;
  return null;
}

export type NudgeTrigger = "time" | "end";

type Lines = Record<NudgeTrigger, string>;

/**
 * The launcher's nudge: a line for the page, and a different one for a
 * visitor who has read to the end ("end") rather than stayed a while ("time").
 */
export function nudgeLine(pathname: string, trigger: NudgeTrigger): string {
  return pageLines(pathname)[trigger];
}

function pageLines(pathname: string): Lines {
  const topic = contextTopic(pathname);
  if (topic === LESSON_REASON)
    return {
      time: "Stuck on this lesson? Ask me.",
      end: "How did this lesson go? Tell me.",
    };
  if (topic === COURSE_REASON)
    return {
      time: "A broken video or link? Tell me.",
      end: "Taking this course? Tell me how it goes.",
    };
  if (/^\/blog\/[^/]+\/?$/.test(pathname))
    return {
      time: "Questions about this post? Ask me.",
      end: "Made it to the end? Tell me what you think.",
    };
  if (pathname.startsWith("/learn"))
    return {
      time: "Questions about the course? Ask me.",
      end: "Thinking of starting? Ask me anything.",
    };
  if (pathname.startsWith("/resources"))
    return {
      time: "Looking for something? Ask me.",
      end: "Know a course that belongs here? Tell me.",
    };
  if (/^\/(oss|projects)(\/|$)/.test(pathname))
    return {
      time: "Questions about my work? Ask me.",
      end: "Want to build something together? Say hi.",
    };
  return {
    time: "Questions or ideas? Ask me.",
    end: "Thanks for reading this far. Say hi?",
  };
}
