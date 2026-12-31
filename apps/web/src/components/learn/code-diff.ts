/**
 * Compares a learner's code with the solution, line by line, for the marks in
 * the solution panel. Spacing and comments don't count, so what is left is
 * what can change the result.
 */

// Strings and chars first, so spaces and `//` inside them are kept.
const PIECES = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'|\/\/.*|\s+/g;

/** A line without its comment and optional spaces; "" when nothing is left. */
function essence(line: string): string {
  return line
    .replace(PIECES, (piece, at: number) => {
      if (piece.startsWith("//")) return "";
      if (piece.trim() !== "") return piece;
      const before = line[at - 1] ?? "";
      const after = line[at + piece.length] ?? "";
      return /\w/.test(before) && /\w/.test(after) ? " " : "";
    })
    .trim();
}

type Line = { n: number; text: string };

const linesOf = (code: string): Line[] =>
  code
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line, i) => ({ n: i + 1, text: essence(line) }))
    .filter((line) => line.text !== "");

export type CodeDiff = {
  /** 1-based lines of the solution that the learner's code doesn't have. */
  missing: number[];
  /** Lines both have, in a different place: `at` in the solution, `mine` in theirs. */
  moved: { at: number; mine: number }[];
  /** 1-based lines of the learner's code that the solution doesn't have. */
  extra: number[];
};

/** Longest common subsequence, so a line in the wrong place counts as different. */
export function diffCode(mine: string, solution: string): CodeDiff {
  const a = linesOf(mine);
  const b = linesOf(solution);
  // common[i][j]: shared lines from a[i] and b[j] on.
  const common = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] =
        a[i].text === b[j].text
          ? common[i + 1][j + 1] + 1
          : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  const onlyB: Line[] = [];
  const onlyA: Line[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].text === b[j].text) {
      i++;
      j++;
    } else if (
      j === b.length ||
      (i < a.length && common[i + 1][j] >= common[i][j + 1])
    ) {
      onlyA.push(a[i++]);
    } else {
      onlyB.push(b[j++]);
    }
  }
  const moved: CodeDiff["moved"] = [];
  for (const line of onlyB) {
    // A lone `}` says nothing about where a line went.
    if (!/\w/.test(line.text)) continue;
    const k = onlyA.findIndex((l) => l.text === line.text);
    if (k >= 0) moved.push({ at: line.n, mine: onlyA.splice(k, 1)[0].n });
  }
  return {
    missing: onlyB
      .map((l) => l.n)
      .filter((n) => !moved.some((m) => m.at === n)),
    moved,
    extra: onlyA.map((l) => l.n),
  };
}

/** The solution's lines to mark. */
export const markedLines = ({ missing, moved }: CodeDiff): number[] =>
  [...missing, ...moved.map((m) => m.at)].sort((x, y) => x - y);

/** [4, 5, 6, 9] → "lines 4 to 6 and 9". */
export function lineList(lines: number[]): string {
  const runs: [number, number][] = [];
  for (const n of lines) {
    const last = runs.at(-1);
    if (last && last[1] === n - 1) last[1] = n;
    else runs.push([n, n]);
  }
  const parts = runs.map(([from, to]) =>
    from === to ? `${from}` : `${from} to ${to}`,
  );
  const list =
    parts.length > 1
      ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
      : parts[0];
  return `${lines.length === 1 ? "line" : "lines"} ${list}`;
}

/** The sentence above the solution. */
export function describeDiff({ missing, moved, extra }: CodeDiff): string {
  if (missing.length + moved.length + extra.length === 0)
    return "Your code is the same, apart from any spacing and comments.";
  const parts = [];
  if (missing.length > 0) parts.push(`Not in your code: ${lineList(missing)}.`);
  if (moved.length > 0) {
    const mine = moved.map((m) => m.mine).sort((x, y) => x - y);
    parts.push(
      `In a different place: ${lineList(moved.map((m) => m.at))}, which ${moved.length === 1 ? "is" : "are"} ${lineList(mine)} in yours.`,
    );
  }
  if (extra.length > 0)
    parts.push(`Only in your code: your ${lineList(extra)}.`);
  parts.push("Different code can pass too.");
  return parts.join(" ");
}
