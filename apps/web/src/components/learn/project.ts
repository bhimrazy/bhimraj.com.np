/**
 * The learner's project in the local stages, rebuilt from the lessons
 * themselves: each `<Files>` block holds whole files, and a lesson's project
 * is every earlier block applied in order. There is no starter repo; the page
 * shows this as "Project so far" and `scripts/check-rust.ts --local` builds
 * and runs it.
 */

/** A whole file, its path relative to the crate folder (`bpe/`). */
export type ProjectFile = { path: string; code: string };

/** What `projectBefore` needs from a lesson. */
export type LessonFiles = {
  slug: string;
  stage: number;
  order: number;
  /** Optional lessons are side trips: their files never reach later lessons. */
  optional?: boolean;
  /** Each `<Files>` block's files, in page order; solution blocks included. */
  files: ProjectFile[][];
};

/** Writes `files` over `state`: a file with the same path is replaced whole. */
export function applyFiles(
  state: Map<string, ProjectFile>,
  files: ProjectFile[],
): void {
  for (const file of files) state.set(file.path, file);
}

/**
 * The project as it stands when `slug` starts: every `<Files>` block of the
 * main-line lessons before it, sorted by path. Empty for the first local
 * lesson, and for a slug that isn't in `lessons`.
 */
export function projectBefore(
  lessons: LessonFiles[],
  slug: string,
): ProjectFile[] {
  const ordered = [...lessons].sort(
    (a, b) => a.stage - b.stage || a.order - b.order,
  );
  const at = ordered.findIndex((l) => l.slug === slug);
  if (at < 0) return [];
  const state = new Map<string, ProjectFile>();
  for (const lesson of ordered.slice(0, at)) {
    if (lesson.optional) continue;
    for (const block of lesson.files) applyFiles(state, block);
  }
  return [...state.values()].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );
}
