export const LESSON_REASON = "This lesson";
export const COURSE_REASON = "This course";
export const BLOG_REASON = "A blog post";

// Order sets the chip wrap at the panel's width: 2 + 3 on most pages, 2 + 2 + 2
// with a page topic, so no row ends on a single chip.
export const GENERAL_REASONS = [
  "Hiring / collab",
  "Your work / OSS",
  "Site feedback",
  BLOG_REASON,
  "Just curious",
] as const;

const REASONS = [LESSON_REASON, COURSE_REASON, ...GENERAL_REASONS] as const;
export type Reason = (typeof REASONS)[number];

export const isReason = (value: string | undefined): value is Reason =>
  REASONS.includes(value as Reason);

export const LESSON_PATH = /^\/learn\/[^/]+\/[^/]+\/?$/;
/** A course page, not the /resources index. */
export const COURSE_PATH = /^\/resources\/[^/]+\/?$/;
export const POST_PATH = /^\/blog\/[^/]+\/?$/;

/** The page-specific topic: a lesson, a course page or a post. */
export function contextTopic(
  pathname: string,
): typeof LESSON_REASON | typeof COURSE_REASON | typeof BLOG_REASON | null {
  if (LESSON_PATH.test(pathname)) return LESSON_REASON;
  if (COURSE_PATH.test(pathname)) return COURSE_REASON;
  if (POST_PATH.test(pathname)) return BLOG_REASON;
  return null;
}
