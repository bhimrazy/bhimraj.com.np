/**
 * An Explain item stores the learner's text and which self-check points
 * they ticked in its one `answer` string, so backups carry both.
 */
export type ExplainAnswer = { text: string; checked: number[] };

const emptyExplain: ExplainAnswer = { text: "", checked: [] };

export function encodeExplain(answer: ExplainAnswer): string {
  return JSON.stringify(answer);
}

/** Lenient: anything that isn't the JSON shape is kept as plain text. */
export function decodeExplain(stored: string | undefined): ExplainAnswer {
  if (!stored) return emptyExplain;
  try {
    const value: unknown = JSON.parse(stored);
    if (
      value &&
      typeof value === "object" &&
      typeof (value as ExplainAnswer).text === "string"
    ) {
      const checked = (value as ExplainAnswer).checked;
      return {
        text: (value as ExplainAnswer).text,
        checked: Array.isArray(checked)
          ? checked.filter((n) => Number.isInteger(n) && n >= 0)
          : [],
      };
    }
  } catch {
    // Not JSON: plain text.
  }
  return { text: stored, checked: [] };
}
