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

export const REASONS = [
  LESSON_REASON,
  COURSE_REASON,
  ...GENERAL_REASONS,
] as const;
export type Reason = (typeof REASONS)[number];

export const isReason = (value: string | undefined): value is Reason =>
  REASONS.includes(value as Reason);

/** The page-specific topic: a lesson, or a course page (not the /resources index). */
export function contextTopic(
  pathname: string,
): typeof LESSON_REASON | typeof COURSE_REASON | null {
  if (pathname.startsWith("/learn/")) return LESSON_REASON;
  if (/^\/resources\/[^/]+\/?$/.test(pathname)) return COURSE_REASON;
  return null;
}
