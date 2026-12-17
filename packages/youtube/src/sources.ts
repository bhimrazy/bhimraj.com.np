import type { PlaylistOrder, PlaylistSource } from "./types";

/** The YAML between the leading `---` fences, or null when there is none. */
export function frontmatterBlock(text: string): string | null {
  return text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? null;
}

// "number" is sorted when the page renders, so the sync fetches it as
// "published".
const orderOf = (value: unknown): PlaylistOrder =>
  value === "playlist" || value === "reverse" ? value : "published";

/**
 * The playlists a course file asks for: the top-level `playlist`, and one
 * per entry in `editions` that has one. Takes parsed frontmatter, so the
 * caller picks the YAML parser (Bun's, in the sync command).
 */
export function toSources(
  course: string,
  data: Record<string, unknown>,
): PlaylistSource[] {
  const editions = Array.isArray(data.editions) ? data.editions : [];
  const sources: PlaylistSource[] = [];
  for (const entry of [data, ...editions]) {
    if (typeof entry !== "object" || entry === null) continue;
    const { playlist, playlistOrder, term } = entry as Record<string, unknown>;
    if (typeof playlist !== "string" || playlist.length === 0) continue;
    const order = orderOf(playlistOrder);
    // Two editions can share a playlist; it's fetched once, in one order.
    const same = sources.find((s) => s.playlist === playlist);
    if (same) {
      if (same.order !== order) {
        throw new Error(
          `${course}: playlist ${playlist} is listed twice with different playlistOrder.`,
        );
      }
      continue;
    }
    sources.push({
      course: typeof term === "string" ? `${course} (${term})` : course,
      playlist,
      order,
    });
  }
  return sources;
}
