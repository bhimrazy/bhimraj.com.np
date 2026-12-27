/**
 * Stages of a learning path. The content build imports this, so it uses
 * no path aliases.
 */

type Step = { resource: string; why: string };

/** A stage as the page needs it: its heading and how many steps it holds. */
export type PathStage = { title: string; goal: string; size: number };

/**
 * A path lists `steps`, or `stages` that each hold steps. Flattening keeps
 * one numbered list, so progress and hours work the same either way.
 * Throws when a path has both, or fewer than two steps.
 */
export function flattenStages(path: {
  slug: string;
  steps: Step[];
  stages: { title: string; goal: string; steps: Step[] }[];
}): { steps: Step[]; stages: PathStage[] } {
  if (path.steps.length > 0 && path.stages.length > 0) {
    throw new Error(
      `Learning path "${path.slug}" has both steps and stages; use one.`,
    );
  }
  const steps =
    path.stages.length > 0 ? path.stages.flatMap((s) => s.steps) : path.steps;
  if (steps.length < 2) {
    throw new Error(`Learning path "${path.slug}" needs at least two steps.`);
  }
  return {
    steps,
    stages: path.stages.map(({ title, goal, steps }) => ({
      title,
      goal,
      size: steps.length,
    })),
  };
}

/**
 * Splits a path's steps back into its stages, each with the 1-based number
 * of its first step. A path without stages is one untitled group.
 */
export function groupByStage<S>(
  steps: S[],
  stages: PathStage[],
): { stage: PathStage | null; first: number; steps: S[] }[] {
  if (stages.length === 0) return [{ stage: null, first: 1, steps }];
  let start = 0;
  return stages.map((stage) => {
    const group = {
      stage,
      first: start + 1,
      steps: steps.slice(start, start + stage.size),
    };
    start += stage.size;
    return group;
  });
}
