/**
 * Pure helpers for learning paths. They take plain data, so tests can run
 * them without the content build.
 */

import type { LearningPath } from "content-collections";
import { courseCode } from "./catalogue";

type ResolvedStep<R> = { resource: R; why: string };

/**
 * Pairs each step with its resource. Throws on a slug that matches no
 * resource, or one listed twice, so a typo fails the build.
 */
export function resolveSteps<R>(
  path: Pick<LearningPath, "steps"> & { slug: string },
  bySlug: ReadonlyMap<string, R>,
): ResolvedStep<R>[] {
  const seen = new Set<string>();
  return path.steps.map((step) => {
    const resource = bySlug.get(step.resource);
    if (!resource) {
      throw new Error(
        `Learning path "${path.slug}" lists "${step.resource}", which isn't a file in src/content/resources.`,
      );
    }
    if (seen.has(step.resource)) {
      throw new Error(
        `Learning path "${path.slug}" lists "${step.resource}" twice.`,
      );
    }
    seen.add(step.resource);
    return { resource, why: step.why };
  });
}

/** Steps a path's preview lists before "+N more"; the path page has them all. */
export const PREVIEW_STEPS = 4;

/**
 * A step's name in a path preview: the set cover word ("Stripe"), else the
 * course code ("CME 295"), else the title.
 */
export function stepName(entry: { title: string; cover?: string }): string {
  return entry.cover ?? courseCode(entry.title) ?? entry.title;
}

/**
 * Video time across a path, from synced lecture lengths only. Steps without
 * lectures (books, unsynced courses) are counted, never estimated.
 */
export function pathVideo(steps: { totalSec: number }[]): {
  totalSec: number;
  untimed: number;
} {
  return {
    totalSec: steps.reduce((sum, s) => sum + s.totalSec, 0),
    untimed: steps.filter((s) => s.totalSec === 0).length,
  };
}
