/**
 * What one step of the model costs. Reading a prompt and writing a word are
 * the same work: every token in the step passes through the whole model.
 *
 * Fitted to our own runs of Qwen3-4B (Q4_K_M) on an Apple M4 with llama.cpp
 * build 11429, on 24 December 2026. The tests keep it within 15% of them.
 */

/** Paid once per step, however many tokens are in it. */
export const STEP_MS = 37;
/** Paid for each token in the step. */
export const TOKEN_MS = 2.9;

export const stepMs = (tokens: number) => STEP_MS + TOKEN_MS * tokens;

/** Notes (KV cache) kept per token: 36 layers × 8 heads × 128 numbers × key and value × 2 bytes. */
export const NOTE_BYTES = 36 * 8 * 128 * 2 * 2;

/** The runs the formula is fitted to, in ms. A range is the lowest and highest run. */
export const MEASURED = {
  /** One step that writes one word for each of `people`; median of three runs. */
  write: [
    { people: 1, ms: 39.7 },
    { people: 2, ms: 39.0 },
    { people: 4, ms: 49.3 },
    { people: 8, ms: 55.3 },
    { people: 16, ms: 83.6 },
  ],
  /** Reading a prompt in one step; mean of three runs. */
  read: [
    { tokens: 64, ms: 197 },
    { tokens: 128, ms: 371 },
    { tokens: 256, ms: 749 },
    { tokens: 512, ms: 1485 },
  ],
  /** A second prompt, by how much of it had to be read again. */
  reread: [
    { tokens: 1523, ms: [4245, 4453] },
    { tokens: 1223, ms: [3624, 3813] },
    { tokens: 23, ms: [109, 115] },
  ],
  /** Longest pause in one stream while a 2,035-token prompt is read in pieces. */
  pause: [
    { piece: 2048, ms: [6040, 6590] },
    { piece: 512, ms: [1620, 1740] },
    { piece: 128, ms: [450, 458] },
  ],
} as const;
