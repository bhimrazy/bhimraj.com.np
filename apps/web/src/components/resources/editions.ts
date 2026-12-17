/**
 * Course editions: the same course as taught in different terms. Pure
 * helpers shared by the content schema's transform and the pages, so tests
 * can run them without the content build.
 */

import type { MaterialKind } from "./taxonomy";

type Material = {
  kind: MaterialKind;
  url: string;
  lecture?: number;
  label?: string;
};

type PlaylistOrder = "published" | "playlist";

/** An edition as written in a resource file's `editions:` list. */
export type EditionInput = {
  term: string;
  url: string;
  playlist?: string;
  playlistOrder: PlaylistOrder;
  materials: Material[];
  people?: string[];
  hide: string[];
};

export type Edition = {
  /** The `?term=` value; see `termSlug`. */
  id: string;
  /** Only a single edition built from an entry's top-level fields can lack one. */
  term?: string;
  url: string;
  playlist?: string;
  playlistOrder: PlaylistOrder;
  /** Lecture numbers count within this edition. */
  materials: Material[];
  /** The edition's own list, else the course's. */
  people: string[];
  /** Raw-title words whose videos the page leaves out; see `keepVideo`. */
  hide: string[];
};

/** "Fall 2024" → "fall-2024". */
export function termSlug(term: string): string {
  return term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * The editions of a resource, newest first. An entry without `editions` gets
 * one, built from its top-level `term`, `url`, `playlist` and `materials`.
 * Throws (failing the build) on a mix of the two or a repeated term.
 */
export function normaliseEditions(
  entry: {
    url?: string;
    term?: string;
    playlist?: string;
    playlistOrder: PlaylistOrder;
    materials: Material[];
    people: string[];
    editions?: EditionInput[];
  },
  file: string,
): [Edition, ...Edition[]] {
  if (!entry.editions) {
    if (!entry.url) throw new Error(`${file}: needs a url or editions.`);
    return [
      {
        id: entry.term ? termSlug(entry.term) : "default",
        term: entry.term,
        url: entry.url,
        playlist: entry.playlist,
        playlistOrder: entry.playlistOrder,
        materials: entry.materials,
        people: entry.people,
        hide: [],
      },
    ];
  }
  if (entry.term || entry.playlist || entry.materials.length > 0) {
    throw new Error(
      `${file}: has editions, so term, playlist and materials belong in an edition.`,
    );
  }
  const seen = new Set<string>();
  const editions = entry.editions.map(({ people, ...edition }) => {
    const id = termSlug(edition.term);
    if (!id || seen.has(id)) {
      throw new Error(`${file}: edition "${edition.term}" needs its own term.`);
    }
    seen.add(id);
    return { ...edition, id, people: people ?? entry.people };
  });
  const [first, ...rest] = editions;
  if (!first) throw new Error(`${file}: editions is empty.`);
  return [first, ...rest];
}

/** Whether a video stays in an edition's lecture list. */
export function keepVideo(rawTitle: string, hide: string[]): boolean {
  const title = rawTitle.toLowerCase();
  return !hide.some((word) => title.includes(word.toLowerCase()));
}

/**
 * The edition a `?term=` value asks for. Only editions with a playlist can be
 * shown on the page; anything else falls back to the first edition.
 */
export function selectEdition<E extends { id: string; playable: boolean }>(
  editions: readonly E[],
  term: string | null,
): E {
  const first = editions[0];
  if (!first) throw new Error("A course needs at least one edition.");
  return (term && editions.find((e) => e.id === term && e.playable)) || first;
}

/**
 * The edition the visitor's last-played lecture belongs to, when that isn't
 * the one on screen, with how many of its lectures they finished.
 */
export function progressElsewhere<
  E extends { id: string; lectureIds: string[] },
>(
  editions: readonly E[],
  shown: string,
  progress: {
    lastVideo: string | null;
    done: ReadonlySet<string>;
  },
): { edition: E; watched: number } | null {
  const { lastVideo, done } = progress;
  if (!lastVideo) return null;
  const edition = editions.find((e) => e.lectureIds.includes(lastVideo));
  if (!edition || edition.id === shown) return null;
  return {
    edition,
    watched: edition.lectureIds.filter((id) => done.has(id)).length,
  };
}

/**
 * Terms for the "Earlier:" line on a card. When every term is the same
 * season ("Fall 2024", "Fall 2023"), the years say it on their own.
 */
export function earlierLine(terms: (string | undefined)[]): string | null {
  const all = terms.filter((t): t is string => Boolean(t));
  const earlier = all.slice(1);
  if (earlier.length === 0) return null;
  const seasons = new Set(all.map((t) => t.match(/^(\D+)\s\d{4}$/)?.[1]));
  const short =
    seasons.size === 1 && !seasons.has(undefined)
      ? earlier.map((t) => t.slice(t.lastIndexOf(" ") + 1))
      : earlier;
  const shown = short.length > 2 ? short.slice(0, 2) : short;
  const more = short.length - shown.length;
  return `Earlier: ${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}
