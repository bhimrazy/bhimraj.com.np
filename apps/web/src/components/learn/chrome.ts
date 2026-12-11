/**
 * Shared chrome for the course pages. Mono caps are kept for two things
 * only: the page's place line and the name of a block. Everything else is
 * sentence case.
 */
export const kicker =
  "font-medium font-mono text-[11px] uppercase tracking-[1.5px]";

/**
 * "count-words-votes" in lesson "count-words" → "votes": a short name that
 * tells same-kind blocks on a page apart for screen readers.
 */
export const itemTitle = (id: string, lesson: string) =>
  id.replace(`${lesson}-`, "").replace(/[-_]+/g, " ").trim();
