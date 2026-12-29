/**
 * A visitor's progress per course, for the /resources cards and the
 * "Continue" panel. Pure, so tests can run it without IndexedDB.
 */

/** A course with synced lectures, as the server sends it. */
export type ProgressCourse = {
  slug: string;
  /** The cover word, e.g. "CS336". */
  code: string;
  /** Every edition, newest first; the first is the default. */
  editions: { id: string; lectures: { id: string; title: string }[] }[];
};

/** What `readCourse` returns, reduced to what counts here. */
export type StoredProgress = {
  lastVideo: string | null;
  done: ReadonlySet<string>;
  updatedAt: string | null;
};

export type CourseStatus = {
  slug: string;
  code: string;
  edition: string;
  isDefault: boolean;
  watched: number;
  total: number;
  /** Where the visitor left off, or the next lecture to watch. */
  current: { id: string; title: string };
  updatedAt: string;
};

/**
 * The visitor's place in a course, or null if they haven't started it. The
 * edition is the one with the lecture last played, else the one with the
 * most lectures ticked off.
 */
export function courseStatus(
  course: ProgressCourse,
  stored: StoredProgress,
): CourseStatus | null {
  const counted = course.editions.map((edition) => ({
    edition,
    watched: edition.lectures.filter((l) => stored.done.has(l.id)).length,
  }));
  const played = stored.lastVideo
    ? counted.find((c) =>
        c.edition.lectures.some((l) => l.id === stored.lastVideo),
      )
    : undefined;
  const pick =
    played ??
    counted.reduce<(typeof counted)[number] | undefined>(
      (best, c) => (c.watched > (best?.watched ?? 0) ? c : best),
      undefined,
    );
  if (!pick) return null;
  const { edition, watched } = pick;
  const lectures = edition.lectures;
  const current =
    lectures.find((l) => l.id === stored.lastVideo) ??
    lectures.find((l) => !stored.done.has(l.id)) ??
    lectures[0];
  if (!current) return null;
  return {
    slug: course.slug,
    code: course.code,
    edition: edition.id,
    isDefault: edition.id === course.editions[0]?.id,
    watched,
    total: lectures.length,
    current,
    updatedAt: stored.updatedAt ?? "",
  };
}

/** Started and not finished, most recent first. */
export function inProgress(
  statuses: Iterable<CourseStatus>,
  limit = 3,
): CourseStatus[] {
  return [...statuses]
    .filter((s) => s.watched < s.total)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

/** Opens the course on that lecture, in its edition. */
export function continueHref(s: CourseStatus): string {
  const params = new URLSearchParams();
  if (!s.isDefault) params.set("term", s.edition);
  params.set("v", s.current.id);
  return `/resources/${s.slug}?${params}`;
}

/** "7 of 23 watched", or null before the first lecture is done. */
export function watchedLabel(status?: CourseStatus): string | null {
  return status && status.watched > 0
    ? `${status.watched} of ${status.total} watched`
    : null;
}
