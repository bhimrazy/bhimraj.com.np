/**
 * The learner's project in the local stages, rebuilt from the lessons
 * themselves: each `<Files>` block holds whole files, and a lesson's project
 * is every earlier block applied in order. There is no starter repo; the page
 * shows this as "Project so far" and `scripts/check-rust.ts --local` builds
 * and runs it.
 */

/**
 * Each course's project, by course slug: the folder it lives in, and a file
 * at its top that every version of the project has.
 */
export const PROJECTS = {
  rust: { folder: "bpe", marker: "Cargo.toml" },
  "llm-server": { folder: "tiny-server", marker: "model.py" },
} satisfies Record<string, { folder: string; marker: string }>;

export type CourseProject = { folder: string; marker: string };

/** A course's project by slug; the Rust course's when it isn't listed. */
export const courseProject = (slug: string): CourseProject =>
  Object.hasOwn(PROJECTS, slug)
    ? PROJECTS[slug as keyof typeof PROJECTS]
    : PROJECTS.rust;

/** Files longer than this many lines show folded, with "Show all N lines". */
export const FOLD_AT = 40;

/**
 * A whole file, its path relative to the project folder. A file a
 * Terminal downloads has its `url` and no code.
 */
export type ProjectFile = { path: string; code: string; url?: string };

/**
 * Files lessons download from this repo, by URL: the path (from apps/web)
 * that the checker copies instead of fetching.
 */
export const DOWNLOADS: Record<string, string> = {
  "https://raw.githubusercontent.com/bhimrazy/bhimraj.com.np/main/apps/web/data/rust/corpus.txt":
    "data/rust/corpus.txt",
};

/**
 * For `curl -L -o <file> <url>` with a known URL: the file name and the
 * repo path to copy. Null for any other curl.
 */
export function download(
  words: string[],
): { name: string; source: string } | null {
  const [program, follow, out, name, url, ...rest] = words;
  if (program !== "curl" || follow !== "-L" || out !== "-o" || rest.length) {
    return null;
  }
  // hasOwn: a URL like "constructor" must not reach Object's prototype.
  const source = Object.hasOwn(DOWNLOADS, url) ? DOWNLOADS[url] : undefined;
  if (!source || !name || /[\\/]/.test(name) || name.startsWith(".")) {
    return null;
  }
  return { name, source };
}

/** What `projectBefore` needs from a lesson. */
export type LessonFiles = {
  slug: string;
  stage: number;
  order: number;
  /** Optional lessons are side trips: their files never reach later lessons. */
  optional?: boolean;
  /**
   * Each `<Files>` block's files and each Terminal's download, in page
   * order (`lessonFiles`); solution blocks included.
   */
  files: ProjectFile[][];
};

/**
 * Why `paths` can't all exist in one folder, or null: the same path twice,
 * two paths that differ only in case (one file on macOS and Windows), or a
 * path that is also another's folder.
 */
export function pathClash(paths: string[]): string | null {
  const seen = new Map<string, string>();
  for (const path of paths) {
    const key = path.toLowerCase();
    const other = seen.get(key);
    if (other === path) return `has "${path}" twice`;
    if (other) return `has "${other}" and "${path}", which differ only in case`;
    seen.set(key, path);
  }
  for (const key of seen.keys()) {
    for (const other of seen.keys()) {
      if (other.startsWith(`${key}/`)) {
        return `has "${seen.get(key)}" as a file and as the folder of "${seen.get(other)}"`;
      }
    }
  }
  return null;
}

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
