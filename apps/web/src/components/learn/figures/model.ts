/**
 * The lessons' programs in a few lines of TypeScript, so every number a
 * figure shows is computed from the lesson's own strings. Pure, for tests.
 */

/** The sentence every stage 1 lesson uses. */
export const SENTENCE = "the cat sat on the mat and the dog sat too";
/** The tokenize figure's sentence. */
export const DEMO_SENTENCE = "the cat sat on the mat";
/** Lesson 2's votes. */
export const VOTES = "yes no yes yes no maybe";

/** `text.split_whitespace()`: Unicode White_Space. JS's `\s` adds U+FEFF and misses U+0085. */
const words = (text: string) =>
  text
    .split(
      /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/,
    )
    .filter(Boolean);

/** `*counts.entry(w).or_insert(0) += 1` over the words; keys in first-seen order. */
function countWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const w of words(text)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return counts;
}

export type Pair = readonly [count: number, word: string];

/** Rust's tuple order: by count, then by the word's bytes. */
function compareTuples(a: Pair, b: Pair): number {
  if (a[0] !== b[0]) return a[0] - b[0];
  return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0;
}

/** Rust's `{:?}` for a `(i32, &str)` tuple. */
const rustTuple = ([n, w]: Pair) => `(${n}, ${JSON.stringify(w)})`;
export const rustVec = (pairs: readonly Pair[]) =>
  `[${pairs.map(rustTuple).join(", ")}]`;

/** Lesson 4's `top_words`: push (count, word), sort, reverse, truncate. */
export function topWords(text: string, k: number): Pair[] {
  const top: Pair[] = [...countWords(text)].map(([w, n]) => [n, w]);
  top.sort(compareTuples);
  top.reverse();
  return top.slice(0, k);
}

/**
 * A stand-in for one run's HashMap order: keys ordered by a string hash, so
 * the column doesn't look like the text. Real runs differ each time.
 */
function hashOrder(key: string): number {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export type SortColumns = {
  map: [word: string, count: number][];
  vec: Pair[];
  sorted: Pair[];
  reversed: Pair[];
  truncated: Pair[];
};

/** Lesson 3's plan, one column per step. */
export function sortColumns(text: string, keep: number): SortColumns {
  const map = [...countWords(text)].sort(
    (a, b) => hashOrder(a[0]) - hashOrder(b[0]),
  );
  const vec: Pair[] = map.map(([w, n]) => [n, w]);
  const sorted = [...vec].sort(compareTuples);
  const reversed = [...sorted].reverse();
  return { map, vec, sorted, reversed, truncated: reversed.slice(0, keep) };
}

export type SlotStep = {
  vote: string;
  /** Position of this vote in the list. */
  index: number;
  /** The key had no slot yet, so `or_insert(0)` made one. */
  isNew: boolean;
  before: number;
  after: number;
  /** The map after this vote, keys in first-seen order. */
  map: [key: string, count: number][];
};

/** One step per vote of `*counts.entry(vote).or_insert(0) += 1`. */
export function slotSteps(text: string): SlotStep[] {
  const counts = new Map<string, number>();
  return words(text).map((vote, index) => {
    const isNew = !counts.has(vote);
    const before = counts.get(vote) ?? 0;
    counts.set(vote, before + 1);
    return { vote, index, isNew, before, after: before + 1, map: [...counts] };
  });
}

/** A learned merge: the two token ids it joins. Merge k makes id 256 + k. */
export type Merge = readonly [left: number, right: number];

const utf8 = (s: string) => [...new TextEncoder().encode(s)];

/** Joins every `pair` in `ids`, left to right, into `newId`. */
export function mergePair(ids: number[], pair: Merge, newId: number): number[] {
  const out: number[] = [];
  for (const id of ids) {
    const last = out.length - 1;
    if (last >= 0 && out[last] === pair[0] && id === pair[1]) out[last] = newId;
    else out.push(id);
  }
  return out;
}

/**
 * The course's BPE trainer, the one lesson 1.6 runs by hand. Each distinct
 * word is counted once, weighted by how often it appears; the most common pair
 * wins, ties going to the pair seen first in word order. A pair seen once can
 * still be merged; training stops early only when no pairs are left.
 */
export function trainBpe(text: string, numMerges: number): Merge[] {
  let table = [...countWords(text)].map(([w, n]) => ({ ids: utf8(w), n }));
  const merges: Merge[] = [];
  for (let k = 0; k < numMerges; k++) {
    const counts = new Map<string, number>();
    for (const { ids, n } of table) {
      for (let i = 0; i + 1 < ids.length; i++) {
        const key = `${ids[i]},${ids[i + 1]}`;
        counts.set(key, (counts.get(key) ?? 0) + n);
      }
    }
    let best: Merge | undefined;
    let bestN = 0;
    for (const { ids } of table) {
      for (let i = 0; i + 1 < ids.length; i++) {
        const n = counts.get(`${ids[i]},${ids[i + 1]}`) ?? 0;
        if (n > bestN) [best, bestN] = [[ids[i], ids[i + 1]], n];
      }
    }
    if (!best) break;
    const pair = best;
    table = table.map(({ ids, n }) => ({
      ids: mergePair(ids, pair, 256 + k),
      n,
    }));
    merges.push(pair);
  }
  return merges;
}

/** The bytes of the whole text, then each merge in the order learned. */
export function encodeBpe(text: string, merges: readonly Merge[]): number[] {
  return merges.reduce(
    (ids, pair, k) => mergePair(ids, pair, 256 + k),
    utf8(text),
  );
}

/** Each id's bytes: 0–255 are single bytes, merge k is its pair joined. */
function vocab(merges: readonly Merge[]): number[][] {
  const tokens = Array.from({ length: 256 }, (_, b) => [b]);
  for (const [a, b] of merges) tokens.push([...tokens[a], ...tokens[b]]);
  return tokens;
}

/** A token's text; one byte of a multi-byte character is shown as hex. */
function tokenText(bytes: number[]): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      new Uint8Array(bytes),
    );
  } catch {
    return bytes.map((b) => `\\x${b.toString(16)}`).join("");
  }
}

/** Word-level ids: each new word gets the next number. */
function wordIds(text: string): Map<string, number> {
  const ids = new Map<string, number>();
  for (const w of words(text)) if (!ids.has(w)) ids.set(w, ids.size);
  return ids;
}

const q = (s: string) => `"${s}"`;

/** The sentence under the slot figure: one vote, or the finished map. */
export function slotNarration(steps: SlotStep[], at: number | null): string {
  if (at === null) {
    const final = steps.at(-1)?.map ?? [];
    const summary = final.map(([k, n]) => `${k} ${n}`).join(", ");
    return `Each vote went to its slot; new slots started at 0. The map ends as ${summary}.`;
  }
  const s = steps[at];
  const head = `Vote ${s.index + 1}, ${q(s.vote)}:`;
  return s.isNew
    ? `${head} no slot yet. or_insert(0) puts 0 in a new slot, and += 1 makes it 1.`
    : `${head} the slot already holds ${s.before}. or_insert(0) leaves it alone, and += 1 makes it ${s.after}.`;
}

/** Lesson 4's `keeps_only_k_words` check, and what the starter gives back. */
export const CHECK_EXAMPLE = {
  test: "keeps_only_k_words",
  text: "a b a c",
  k: 1,
  starter: "[]",
} as const;

export type TokenView = {
  pieces: { text: string; id: number }[];
  /** One line on how the pieces were made. */
  note: string;
};

/** Lesson 1.6's four merges, learned from `SENTENCE`. */
const DEMO_MERGES = trainBpe(SENTENCE, 4);

/**
 * The two views of the tokenize figure: whole words, and `text` encoded with
 * the course's BPE after lesson 1.6's four merges.
 */
export function tokenizeViews(text: string): {
  words: TokenView;
  bpe: TokenView;
} {
  const wIds = wordIds(text);
  const ws = words(text);
  const tokens = vocab(DEMO_MERGES);
  const show = (id: number) => tokenText(tokens[id]);
  const merges = DEMO_MERGES.map(
    // No-break spaces keep each merge on one line.
    ([a, b], k) =>
      `${show(a)}+${show(b)}\u00a0→\u00a0${show(256 + k)}\u00a0(${256 + k})`,
  );
  return {
    words: {
      pieces: ws.map((w) => ({ text: w, id: wIds.get(w) ?? -1 })),
      note: `${ws.length} words, ${wIds.size} different, so ${wIds.size} ids. A word it has not seen has no id at all.`,
    },
    bpe: {
      pieces: encodeBpe(text, DEMO_MERGES).map((id) => ({
        text: show(id),
        id,
      })),
      note: `Starts from bytes and applies the ${merges.length} merges in order: ${merges.join(", ")}. Spaces are never merged; each stays\u00a032.`,
    },
  };
}
