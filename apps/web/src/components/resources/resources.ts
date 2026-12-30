import { getPlaylist, type Lecture } from "@bhimrazy/youtube";
import {
  allLearningPaths,
  allResources,
  type LearningPath,
  type Resource,
} from "content-collections";
import { formatHours, formatShortDate } from "@/lib/format";
import {
  coverWord,
  groupOf,
  isRecommended,
  sizeLabel,
  titleWithoutCode,
} from "./catalogue";
import type { ProgressCourse } from "./course-progress";
import {
  byNumber,
  dropSeriesPrefix,
  earlierLine,
  type Edition,
  keepVideo,
} from "./editions";
import { pathVideo, resolveSteps, stepName } from "./paths";
import type { PathStage } from "./stages";
import type { TopicGroup } from "./taxonomy";

/** Featured first, then newest added. */
export function getSortedResources(): Resource[] {
  return [...allResources].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) || b.added.localeCompare(a.added),
  );
}

export function getResource(slug: string): Resource | undefined {
  return allResources.find((r) => r._meta.path === slug);
}

/**
 * An edition's synced lectures, the default edition's when none is given;
 * empty until the sync has fetched its playlist.
 */
export function getLectures(
  resource: Resource,
  edition: Edition = resource.editions[0],
): Lecture[] {
  if (!edition.playlist) return [];
  const lectures = (getPlaylist(edition.playlist)?.lectures ?? [])
    .filter((l) => keepVideo(l.rawTitle, edition.hide))
    .map((l) => ({
      ...l,
      title: edition.titles[l.id] ?? dropSeriesPrefix(l.title, l.number),
    }));
  return edition.playlistOrder === "number" ? byNumber(lectures) : lectures;
}

export function totalSeconds(lectures: Lecture[]): number {
  return lectures.reduce((sum, l) => sum + l.durationSec, 0);
}

/** The fields a card needs; the body and notes stay on the server. */
export type ResourceCardData = Omit<
  Resource,
  "_meta" | "content" | "notes" | "prereqs" | "editions" | "cover"
> & {
  slug: string;
  lectureCount: number;
  totalSec: number;
  /** "Earlier: 2024, 2023" for a course with older editions. */
  earlier: string | null;
  earlierCount: number;
  /** Every edition's term, for search. */
  terms: string[];
  /** The cover's big word; see `coverWord`. */
  cover: string;
  /** The title without the code the cover shows. */
  shortTitle: string;
  /** Its name in a path preview; see `stepName`. */
  stepName: string;
  /** "18 lectures · 23h", "Book". */
  size: string;
  group: TopicGroup;
  recommended: boolean;
};

export function toCardData(resource: Resource): ResourceCardData {
  const {
    _meta,
    content: _,
    notes: _notes,
    prereqs: _prereqs,
    editions,
    cover: _cover,
    ...rest
  } = resource;
  const lectures = getLectures(resource);
  const terms = editions.map((e) => e.term);
  const cover = coverWord(resource);
  const card = {
    ...rest,
    slug: _meta.path,
    lectureCount: lectures.length,
    totalSec: totalSeconds(lectures),
    earlier: earlierLine(terms),
    earlierCount: editions.length - 1,
    terms: terms.filter((t): t is string => Boolean(t)),
    cover,
    shortTitle: titleWithoutCode(resource.title),
    stepName: stepName(resource),
    group: groupOf(resource.topics),
    recommended: isRecommended(resource),
  };
  return { ...card, size: sizeLabel(card) };
}

/**
 * Courses with synced lectures, with every edition's lecture IDs and titles,
 * for reading the visitor's progress in the browser.
 */
export function getProgressCourses(): ProgressCourse[] {
  return allResources.flatMap((resource) => {
    const editions = resource.editions.map((edition) => ({
      id: edition.id,
      lectures: getLectures(resource, edition).map(({ id, title }) => ({
        id,
        title,
      })),
    }));
    if (!editions.some((e) => e.lectures.length > 0)) return [];
    return [{ slug: resource._meta.path, code: coverWord(resource), editions }];
  });
}

/** "36 entries · 322h of lectures · updated Dec 19, 2026". */
export function catalogueOverview(resources: ResourceCardData[]): string {
  const totalSec = resources.reduce((sum, r) => sum + r.totalSec, 0);
  const updated =
    resources
      .map((r) => r.added)
      .sort()
      .at(-1) ?? null;
  return [
    `${resources.length} entries`,
    totalSec > 0 && `${formatHours(totalSec)} of lectures`,
    // The date alone: "2026-12-17T00:04" parses as local time, which the
    // UTC formatter can turn into the day before.
    updated && `updated ${formatShortDate(updated.slice(0, 10))}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export type PathStep = {
  resource: ResourceCardData;
  why: string;
  /** Synced lecture IDs, for reading the visitor's saved progress. */
  lectureIds: string[];
};

export type ResolvedPath = {
  slug: string;
  title: string;
  promise: string;
  forWho: string;
  startIf: string;
  intro: string | null;
  steps: PathStep[];
  /** Headings over runs of steps; empty for a path without stages. */
  stages: PathStage[];
  /** Synced lecture time across all steps. */
  totalSec: number;
  /** Steps with no synced lectures, left out of `totalSec`. */
  untimed: number;
};

function resolvePath(path: LearningPath): ResolvedPath {
  const slug = path._meta.path;
  const bySlug = new Map(allResources.map((r) => [r._meta.path, r]));
  const steps = resolveSteps({ slug, steps: path.steps }, bySlug).map(
    ({ resource, why }) => ({
      resource: toCardData(resource),
      why,
      // A path step counts the default edition, the one the path links to.
      lectureIds: getLectures(resource).map((l) => l.id),
    }),
  );
  return {
    slug,
    title: path.title,
    promise: path.promise,
    forWho: path.forWho,
    startIf: path.startIf,
    intro: path.intro,
    steps,
    stages: path.stages,
    ...pathVideo(steps.map((s) => s.resource)),
  };
}

/** Every path, resolved; throws (failing the build) on a bad step. */
export function getPaths(): ResolvedPath[] {
  return [...allLearningPaths]
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
    .map(resolvePath);
}

export function getPath(slug: string): ResolvedPath | undefined {
  return getPaths().find((p) => p.slug === slug);
}

/** Paths that include a resource, with its 1-based position in each. */
export function getPathsWith(
  resourceSlug: string,
): { path: ResolvedPath; position: number }[] {
  return getPaths().flatMap((path) => {
    const index = path.steps.findIndex((s) => s.resource.slug === resourceSlug);
    return index >= 0 ? [{ path, position: index + 1 }] : [];
  });
}
