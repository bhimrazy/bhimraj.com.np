/**
 * Course channels pack the course name, term and lecture number into every
 * title ("Stanford CME295 … | Autumn 2026 | Lecture 1 - Transformers"). The
 * page already shows the course and a number column, so this keeps the part
 * that names the lecture.
 */

/** Words that mark a segment as course branding rather than the topic. */
const COURSE_MARKERS =
  /\b(stanford|mit|harvard|berkeley|cmu|autumn|fall|spring|winter|summer)\b|\b(cs|cme|ee|ms&e)\s?\d{2,3}[a-z]?\b|\b\d\.\d{3,4}\b/i;

const LECTURE_NUMBER = /\blec(?:ture)?[\s-]*(\d{1,3})[a-z]?\b/i;

/** A trailing "- 02042026" (MMDDYYYY): the day the class met. */
const TRAILING_DATE = /\s+[-–]\s+(\d{2})(\d{2})(\d{4})$/;

/**
 * The class date a title ends with, as "2026-02-04", or null. Some channels
 * upload a whole term at once, so this is the only record of the order.
 */
export function titleDate(raw: string): string | null {
  const m = raw.trim().match(TRAILING_DATE);
  if (!m) return null;
  const [, month, day, year] = m;
  if (Number(month) < 1 || Number(month) > 12) return null;
  if (Number(day) < 1 || Number(day) > 31) return null;
  return `${year}-${month}-${day}`;
}

export type CleanTitle = {
  title: string;
  number: number | null;
  speakers: string | null;
};

export function cleanLectureTitle(raw: string): CleanTitle {
  let text = raw.replace(/\s+/g, " ").trim();
  if (titleDate(text)) text = text.replace(TRAILING_DATE, "");

  // "CMU Advanced NLP Fall 2025 (3): Topic" and "CMU AI Agents 2026: 3.
  // Topic": a numbered series with no " | " for the segment split below.
  const series = text.match(
    /^(.+?)(?:\s\((\d{1,3})\):|:\s(\d{1,3})\.)\s+(.+)$/,
  );
  if (series && COURSE_MARKERS.test(series[1] ?? "")) {
    return {
      title: series[4] ?? text,
      number: Number(series[2] ?? series[3]),
      speakers: null,
    };
  }

  const number = Number(text.match(LECTURE_NUMBER)?.[1]) || null;

  let speakers: string | null = null;
  const kept: string[] = [];
  for (const segment of text.split(/\s+\|\s+/)) {
    if (COURSE_MARKERS.test(segment)) {
      // "Stanford CS193T Lecture 7 with Cynthia Bailey" → speaker credit.
      speakers ??= segment.match(/\bwith\s+(.+)$/i)?.[1]?.trim() ?? null;
      continue;
    }
    kept.push(segment);
  }

  let title = (kept.length > 0 ? kept : [text]).join(" | ");
  title = title
    // Trailing "(MIT 6.5940 Fall 2026)"-style credits, or a bare "(2026)".
    .replace(/\s*\(([^()]*)\)\s*$/, (match, inner: string) =>
      COURSE_MARKERS.test(inner) || /^\d{4}$/.test(inner) ? "" : match,
    )
    // Leading "EfficientML.ai Lecture 19 - ", "Lecture 1: ", "Lecture-8-"
    // or "Lecture 03A - ".
    .replace(/^.*?\blecture[\s-]*\d{1,3}[a-z]?\s*[-–—:]\s*/i, "")
    // MIT slide-file names: "Lec19-Distributed-Training (Part I)".
    .replace(/^lec\d{1,3}[-_](\S+)/i, (_, slug: string) =>
      slug.replace(/[-_]+/g, " "),
    )
    .trim();

  return { title: title || text, number, speakers };
}
