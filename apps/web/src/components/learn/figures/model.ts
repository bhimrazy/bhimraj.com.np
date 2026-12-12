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

/** `text.split_whitespace()`. */
const words = (text: string) => text.split(/\s+/).filter(Boolean);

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

export type Bpe = {
  /** Each word's pieces after the merges; a leading space belongs to the word. */
  pieces: string[][];
  merges: [left: string, right: string][];
  /** Piece → id: single characters first, then merges, in the order learned. */
  ids: Map<string, number>;
};

/**
 * A tiny byte-pair encoding trained on `text` alone. Words keep their
 * leading space (GPT style); each round merges the most frequent adjacent
 * pair, ties going to the pair seen first.
 */
export function trainBpe(text: string, rounds: number): Bpe {
  const ws = words(text).map((w, i) => (i === 0 ? w : ` ${w}`));
  const ids = new Map<string, number>();
  for (const ch of ws.join("")) if (!ids.has(ch)) ids.set(ch, ids.size);
  let pieces = ws.map((w) => [...w]);
  const merges: [string, string][] = [];

  for (let r = 0; r < rounds; r++) {
    const seen = new Map<string, { pair: [string, string]; n: number }>();
    for (const p of pieces) {
      for (let i = 0; i + 1 < p.length; i++) {
        const key = `${p[i]}\u0000${p[i + 1]}`;
        const entry = seen.get(key) ?? { pair: [p[i], p[i + 1]], n: 0 };
        entry.n++;
        seen.set(key, entry);
      }
    }
    let best: { pair: [string, string]; n: number } | undefined;
    // Map keeps first-seen order, so `>` leaves ties with the earlier pair.
    for (const e of seen.values()) if (!best || e.n > best.n) best = e;
    if (!best || best.n < 2) break;
    const [a, b] = best.pair;
    merges.push([a, b]);
    ids.set(a + b, ids.size);
    pieces = pieces.map((p) => {
      const out: string[] = [];
      for (let i = 0; i < p.length; i++) {
        if (p[i] === a && p[i + 1] === b) {
          out.push(a + b);
          i++;
        } else out.push(p[i]);
      }
      return out;
    });
  }
  return { pieces, merges, ids };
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

/** The two views of the tokenize figure: whole words, and BPE pieces. */
export function tokenizeViews(text: string): {
  words: TokenView;
  bpe: TokenView;
} {
  const wIds = wordIds(text);
  const ws = words(text);
  const bpe = trainBpe(text, 10);
  const pieces = bpe.pieces.flat();
  const merges = bpe.merges.map(([a, b]) => `${a}+${b} → ${a + b}`);
  return {
    words: {
      pieces: ws.map((w) => ({ text: w, id: wIds.get(w) ?? -1 })),
      note: `${ws.length} words, ${wIds.size} different, so ${wIds.size} ids. A word it has not seen has no id at all.`,
    },
    bpe: {
      pieces: pieces.map((p) => ({ text: p, id: bpe.ids.get(p) ?? -1 })),
      note: `Starts from single characters and merges the most common pair: ${merges.join(", ")}. Common text becomes one piece; rare words stay split.`,
    },
  };
}
