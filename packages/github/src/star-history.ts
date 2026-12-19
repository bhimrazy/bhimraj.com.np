export type StarPoint = { t: number; stars: number };

// Safety cap on /stargazers/history pages (100 weeks each).
export const STAR_HISTORY_MAX_PAGES = 20;
export const STAR_HISTORY_POINTS = 40;

/**
 * Downsamples sorted star timestamps into a cumulative growth series of at most
 * `STAR_HISTORY_POINTS` evenly-spaced points. The final point is bumped to the
 * repo's reported total in case pagination was capped.
 *
 * Pure and dependency-free so it can be unit-tested in isolation.
 *
 * @param timestamps - Star times (epoch ms), sorted ascending
 * @param totalStars - Repo's reported total, used to backfill the last point
 */
export function buildStarHistory(
  timestamps: number[],
  totalStars: number,
): StarPoint[] {
  const n = timestamps.length;
  if (n === 0) return [];
  if (n === 1) return [{ t: timestamps[0], stars: totalStars }];

  const sampleCount = Math.min(STAR_HISTORY_POINTS, n);
  const points: StarPoint[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const idx = Math.round((i / (sampleCount - 1)) * (n - 1));
    points.push({ t: timestamps[idx], stars: idx + 1 });
  }
  points[points.length - 1].stars = Math.max(
    points[points.length - 1].stars,
    totalStars,
  );
  return points;
}

const DAY_SECONDS = 86_400;

export type StarWeek = { week: number; total: number; days: number[] };

/**
 * Expands the weekly buckets from `/stargazers/history` into one timestamp
 * (epoch ms, start of the day) per star, sorted ascending, so the result can go
 * straight into `buildStarHistory`. Pages may arrive in any order.
 */
export function weeksToTimestamps(weeks: StarWeek[]): number[] {
  const timestamps: number[] = [];
  for (const { week, days } of [...weeks].sort((a, b) => a.week - b.week)) {
    days.forEach((count, day) => {
      const t = (week + day * DAY_SECONDS) * 1000;
      for (let i = 0; i < count; i++) timestamps.push(t);
    });
  }
  return timestamps;
}
