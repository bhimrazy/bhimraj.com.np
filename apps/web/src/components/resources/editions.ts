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

type PlaylistOrder = "published" | "playlist" | "reverse" | "number";

/** An edition as written in a resource file's `editions:` list. */
export type EditionInput = {
  term: string;
  url: string;
  playlist?: string;
  playlistOrder: PlaylistOrder;
  materials: Material[];
  people?: string[];
  hide: string[];
  titles: Record<string, string>;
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
  /** My titles by video ID, in place of the synced ones. */
  titles: Record<string, string>;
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
 * one, built from its top-level `term`, `url`, `playlist`, `materials`,
 * `hide` and `titles`. Throws (failing the build) on a mix of the two or a
 * repeated term.
 */
export function normaliseEditions(
  entry: {
    url?: string;
    term?: string;
    playlist?: string;
    playlistOrder: PlaylistOrder;
    materials: Material[];
    people: string[];
    hide: string[];
    titles: Record<string, string>;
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
        hide: entry.hide,
        titles: entry.titles,
      },
    ];
  }
  if (
    entry.term ||
    entry.playlist ||
    entry.materials.length > 0 ||
    entry.playlistOrder !== "published" ||
    entry.hide.length > 0 ||
    Object.keys(entry.titles).length > 0
  ) {
    throw new Error(
      `${file}: has editions, so term, playlist, playlistOrder, materials, hide and titles belong in an edition.`,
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

/**
 * Drops a leading "<series> | " the title cleaner kept, as in "EfficientML.ai
 * 2024 | Introduction to SVDQuant". Only for videos without a lecture number:
 * numbered titles went through the cleaner, and a "|" there is the topic's.
 */
export function dropSeriesPrefix(title: string, number: number | null): string {
  if (number !== null) return title;
  const rest = title.replace(/^[^|]*\s\|\s+/, "");
  return rest || title;
}

/** Lectures by their number, keeping order among equals; unnumbered last. */
export function byNumber<L extends { number: number | null }>(
  lectures: L[],
): L[] {
  return lectures
    .map((l, i) => ({ l, i }))
    .sort(
      (a, b) =>
        (a.l.number ?? Number.POSITIVE_INFINITY) -
          (b.l.number ?? Number.POSITIVE_INFINITY) || a.i - b.i,
    )
    .map(({ l }) => l);
}

/** Whether a video stays in an edition's lecture list. */
export function keepVideo(rawTitle: string, hide: string[]): boolean {
  const title = rawTitle.toLowerCase();
  return !hide.some((word) => title.includes(word.toLowerCase()));
}

/**
 * The edition a `?term=` value asks for. Only editions with a playlist can be
 * shown on the page; anything else falls back to the first playable one.
 */
export function selectEdition<E extends { id: string; playable: boolean }>(
  editions: readonly E[],
  term: string | null,
): E {
  const first = editions[0];
  if (!first) throw new Error("A course needs at least one edition.");
  return (
    (term && editions.find((e) => e.id === term && e.playable)) ||
    editions.find((e) => e.playable) ||
    first
  );
}

/**
 * The edition the visitor was last watching, when that isn't the one on
 * screen, with how many of its lectures they finished. That's the edition of
 * the last lecture played; with none (lectures only ticked off), the one with
 * the most ticks, if the edition on screen has none.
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
  const counted = editions.map((edition) => ({
    edition,
    watched: edition.lectureIds.filter((id) => done.has(id)).length,
  }));
  const played = lastVideo
    ? counted.find((c) => c.edition.lectureIds.includes(lastVideo))
    : undefined;
  if (played) return played.edition.id === shown ? null : played;
  if (counted.some((c) => c.edition.id === shown && c.watched > 0)) {
    return null;
  }
  const most = counted.reduce<(typeof counted)[number] | null>(
    (best, c) => (c.watched > (best?.watched ?? 0) ? c : best),
    null,
  );
  return most && most.edition.id !== shown ? most : null;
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
