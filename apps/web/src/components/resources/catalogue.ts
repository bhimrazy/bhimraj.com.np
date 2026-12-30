/**
 * Pure helpers for the /resources catalogue: cover words, grouping and
 * filtering. They take plain data, so tests can run them without the
 * content build.
 */

import { formatHours } from "@/lib/format";
import {
  GROUP_INFO,
  KIND_LABELS,
  RESOURCE_KINDS,
  type ResourceKind,
  type ResourceStatus,
  type ResourceTopic,
  SHORT_KINDS,
  SHORT_LABEL,
  TOPIC_GROUP,
  TOPIC_GROUPS,
  TOPIC_LABELS,
  type TopicGroup,
  type TopicHue,
} from "./taxonomy";

/** Spelled out in full so Tailwind finds the classes. */
const HUE_CLASSES: Record<TopicHue, { edge: string; dot: string }> = {
  amber: { edge: "border-t-site-topic-amber", dot: "bg-site-topic-amber" },
  blue: { edge: "border-t-site-topic-blue", dot: "bg-site-topic-blue" },
  green: { edge: "border-t-site-topic-green", dot: "bg-site-topic-green" },
  violet: { edge: "border-t-site-topic-violet", dot: "bg-site-topic-violet" },
  teal: { edge: "border-t-site-topic-teal", dot: "bg-site-topic-teal" },
  stone: { edge: "border-t-site-topic-stone", dot: "bg-site-topic-stone" },
  rose: { edge: "border-t-site-topic-rose", dot: "bg-site-topic-rose" },
};

export const hueOf = (group: TopicGroup) => HUE_CLASSES[GROUP_INFO[group].hue];

/**
 * The course code a title starts with: "CS336: Language Modeling" → "CS336",
 * "15-445/645: Database Systems" → "15-445". A code is one or two words with
 * a digit in them, so "Neural Networks: Zero to Hero" has none.
 */
export function courseCode(title: string): string | null {
  const prefix = title.match(/^([^:]{2,24}):\s/)?.[1]?.trim();
  if (!prefix || !/\d/.test(prefix) || prefix.split(/\s+/).length > 2) {
    return null;
  }
  // Cross-listed numbers ("CS294/194-196") keep the first.
  return prefix.split("/")[0] ?? prefix;
}

/** The title without the code the cover already shows. */
export function titleWithoutCode(title: string): string {
  return courseCode(title) ? title.slice(title.indexOf(":") + 1).trim() : title;
}

/**
 * The big word on a card's cover: the `cover` field, else the course code,
 * else the first person's surname, else the source. Never the title, which
 * sits right under it.
 */
export function coverWord(entry: {
  title: string;
  cover?: string;
  people: string[];
  source: string;
}): string {
  const surname = entry.people[0]?.trim().split(/\s+/).at(-1);
  return entry.cover ?? courseCode(entry.title) ?? surname ?? entry.source;
}

/** What the entry amounts to: "18 lectures · 23h", "Book", "Course site". */
export function sizeLabel(entry: {
  kind: ResourceKind;
  video: boolean;
  lectureCount: number;
  totalSec: number;
}): string {
  const n = entry.lectureCount;
  if (n > 0) {
    return `${n} ${n === 1 ? "lecture" : "lectures"} · ${formatHours(entry.totalSec)}`;
  }
  if (entry.kind === "course") {
    return entry.video ? "Video lectures" : "Course site";
  }
  return KIND_LABELS[entry.kind].one;
}

/** The size, or "Video" for a recording whose lectures aren't synced. */
export const shortSize = (entry: {
  video: boolean;
  lectureCount: number;
  size: string;
}): string => (entry.video && entry.lectureCount === 0 ? "Video" : entry.size);

/** The group an entry sits in: its first topic's. */
export function groupOf(topics: readonly ResourceTopic[]): TopicGroup {
  const [first] = topics;
  if (!first) throw new Error("A resource needs at least one topic.");
  return TOPIC_GROUP[first];
}

/** Every group a filter chip finds the entry under. */
export function groupsOf(topics: readonly ResourceTopic[]): TopicGroup[] {
  return TOPIC_GROUPS.filter((g) => topics.some((t) => TOPIC_GROUP[t] === g));
}

export function isRecommended(entry: {
  featured: boolean;
  status?: ResourceStatus;
}): boolean {
  return entry.featured || entry.status === "recommended";
}

/** The fields the catalogue sorts, groups and searches on. */
export type CatalogueEntry = {
  slug: string;
  title: string;
  kind: ResourceKind;
  source: string;
  people: string[];
  topics: ResourceTopic[];
  tldr: string;
  note?: string;
  terms: string[];
  cover: string;
  recommended: boolean;
  /** A blog's start-here posts; search matches their titles. */
  posts?: { title: string }[];
};

/** One kind, or every short one at once. */
export type KindFilter = ResourceKind | "short";

export const kindLabel = (kind: KindFilter) =>
  kind === "short" ? SHORT_LABEL : KIND_LABELS[kind];

/** Every kind filter that finds the entry. */
export const kindFiltersOf = (kind: ResourceKind): KindFilter[] =>
  SHORT_KINDS.includes(kind) ? ["short", kind] : [kind];

/** What narrows the list: a topic group, a kind, a year and the search. */
export type Filters = {
  topic: TopicGroup | null;
  kind: KindFilter | null;
  year: number | null;
  q: string;
};

export const NO_FILTERS: Filters = {
  topic: null,
  kind: null,
  year: null,
  q: "",
};

export function isFiltered(f: Filters): boolean {
  return Boolean(f.topic || f.kind || f.year || f.q.trim());
}

/**
 * The years an entry ran, from every edition's term: "Fall 2024" → 2024,
 * "2022–2024" → 2022, 2023 and 2024. Newest first.
 */
export function yearsOf(terms: readonly string[]): number[] {
  const years = new Set<number>();
  for (const term of terms) {
    for (const [, from, to] of term.matchAll(
      /(\d{4})(?:\s*[–-]\s*(\d{4}))?/g,
    )) {
      const start = Number(from);
      const end = to ? Number(to) : start;
      for (let y = start; y <= end && y - start < 50; y++) years.add(y);
    }
  }
  return [...years].sort((a, b) => b - a);
}

export function haystack(r: CatalogueEntry): string {
  return [
    r.title,
    r.cover,
    r.source,
    ...r.terms,
    r.tldr,
    r.note,
    KIND_LABELS[r.kind].one,
    ...r.people,
    ...(r.posts ?? []).map((p) => p.title),
    ...r.topics.map((t) => TOPIC_LABELS[t]),
    ...groupsOf(r.topics).map((g) => GROUP_INFO[g].label),
  ]
    .join(" ")
    .toLowerCase();
}

/** Every word in the query must appear somewhere in the entry. */
export function matches(
  r: CatalogueEntry,
  f: Filters,
  /** The entry's `haystack`, when the caller keeps them. */
  text?: string,
): boolean {
  if (f.kind && !kindFiltersOf(r.kind).includes(f.kind)) return false;
  if (f.topic && !groupsOf(r.topics).includes(f.topic)) return false;
  if (f.year && !yearsOf(r.terms).includes(f.year)) return false;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const all = text ?? haystack(r);
  return words.every((w) => all.includes(w));
}

/** A topic page's entries, in sections by kind: courses first. */
export function kindSections<T extends { kind: ResourceKind }>(
  entries: T[],
): { kind: ResourceKind; items: T[] }[] {
  return RESOURCE_KINDS.map((kind) => ({
    kind,
    items: entries.filter((e) => e.kind === kind),
  })).filter((s) => s.items.length > 0);
}

/** Courses, then books, talks and the rest; the given order within each. */
function byKind<T extends { kind: ResourceKind }>(entries: T[]): T[] {
  return RESOURCE_KINDS.flatMap((k) => entries.filter((e) => e.kind === k));
}

/** A filtered view: recommended entries first, then by kind. */
export function recommendedFirst<
  T extends { kind: ResourceKind; recommended: boolean },
>(entries: T[]): T[] {
  return [
    ...byKind(entries.filter((e) => e.recommended)),
    ...byKind(entries.filter((e) => !e.recommended)),
  ];
}

export type Group<T> = { id: "recommended" | TopicGroup; items: T[] };

/**
 * The All view: "Recommended" first, then one group per topic group, each
 * entry in its first topic's group. Empty groups are left out.
 */
export function groupForAll<
  T extends {
    kind: ResourceKind;
    topics: ResourceTopic[];
    recommended: boolean;
  },
>(entries: T[]): Group<T>[] {
  const groups: Group<T>[] = [
    { id: "recommended", items: byKind(entries.filter((e) => e.recommended)) },
    ...TOPIC_GROUPS.map((id) => ({
      id,
      items: byKind(
        entries.filter((e) => !e.recommended && groupOf(e.topics) === id),
      ),
    })),
  ];
  return groups.filter((g) => g.items.length > 0);
}

/**
 * "2 more also cover LLMs": what a topic's page lists beyond the rows under
 * its heading, since an entry is listed once, under its first topic.
 */
export function alsoCovers(
  entries: readonly { topics: ResourceTopic[] }[],
  group: TopicGroup,
  shown: number,
): string | null {
  const total = entries.filter((e) => groupsOf(e.topics).includes(group));
  const more = total.length - shown;
  if (more <= 0) return null;
  return `${more} more also ${more === 1 ? "covers" : "cover"} ${GROUP_INFO[group].label}`;
}

/** Map key → count, for the chips. */
export function countBy<T, K>(
  items: T[],
  keys: (item: T) => K[],
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const item of items) {
    for (const key of keys(item)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** "8 courses, 2 books and 1 talk". */
export function kindSummary(kinds: ResourceKind[]): string {
  const counts = countBy(kinds, (k) => [k]);
  const parts = RESOURCE_KINDS.filter((k) => counts.has(k)).map((k) => {
    const n = counts.get(k) ?? 0;
    return `${n} ${(n === 1 ? KIND_LABELS[k].one : KIND_LABELS[k].many).toLowerCase()}`;
  });
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/**
 * Filters from the query string. `topic` takes a group, or a topic, which
 * maps to its group, so links from before the groups still work.
 */
export function parseFilters(
  search: string,
  kinds: readonly ResourceKind[],
): Filters {
  const params = new URLSearchParams(search);
  const topic = params.get("topic");
  const kind = params.get("kind");
  const year = params.get("year");
  const group = TOPIC_GROUPS.includes(topic as TopicGroup)
    ? (topic as TopicGroup)
    : topic && Object.hasOwn(TOPIC_GROUP, topic)
      ? TOPIC_GROUP[topic as ResourceTopic]
      : null;
  return {
    topic: group,
    kind: kinds.flatMap(kindFiltersOf).find((k) => k === kind) ?? null,
    year: year && /^\d{4}$/.test(year) ? Number(year) : null,
    q: params.get("q") ?? "",
  };
}

export function filtersToSearch(f: Filters): string {
  const params = new URLSearchParams();
  if (f.topic) params.set("topic", f.topic);
  if (f.kind) params.set("kind", f.kind);
  if (f.year) params.set("year", String(f.year));
  if (f.q.trim()) params.set("q", f.q.trim());
  const search = params.toString();
  return search ? `?${search}` : "";
}
