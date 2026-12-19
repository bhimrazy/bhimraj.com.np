/**
 * References are caption-sized, one or two lines each. Up to 10 fit about one
 * screen; past that the list outweighs the end of the post, so only the first
 * few show and the rest sit behind a control.
 */
export const COLLAPSE_REFERENCES_AFTER = 10;
export const REFERENCES_SHOWN = 5;

export interface ReferenceSplit {
  /** How many entries stay visible. */
  shown: number;
  /** Text of the control that opens the rest. */
  label: string;
}

/** Null when the list is short enough to show whole. */
export function splitReferences(
  count: number,
  threshold = COLLAPSE_REFERENCES_AFTER,
  shown = REFERENCES_SHOWN,
): ReferenceSplit | null {
  if (count <= threshold) return null;
  return { shown, label: `Show all ${count} references` };
}
