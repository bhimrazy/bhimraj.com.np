/**
 * rustc's output for lesson 1's Predict program (`first-run-predict-total`),
 * copied from outputs.json. A test fails when the recording changes.
 */
export const E0384_OUTPUT = `error[E0384]: cannot assign twice to immutable variable \`total\`
 --> src/main.rs:6:9
  |
3 |     let total = 0;
  |         ----- first assignment to \`total\`
...
6 |         total += 1;
  |         ^^^^^^^^^^ cannot assign twice to immutable variable
  |
help: consider making this binding mutable
  |
3 |     let mut total = 0;
  |         +++`;

export type ErrorPart = {
  n: 1 | 2 | 3 | 4;
  name: string;
  lines: string[];
};

/**
 * Splits a rustc error into its four parts: the headline, the `-->`
 * location, the labelled source, and `help:` to the end.
 */
export function errorParts(output: string): ErrorPart[] {
  const lines = output.split("\n");
  const at = lines.findIndex((l) => l.trimStart().startsWith("--> "));
  const help = lines.findIndex((l) => l.startsWith("help:"));
  if (at < 1 || help < at) {
    throw new Error("errorParts: expected a headline, `-->` and `help:`.");
  }
  return [
    { n: 1, name: "What went wrong", lines: lines.slice(0, at) },
    { n: 2, name: "Where", lines: [lines[at]] },
    { n: 3, name: "The code", lines: lines.slice(at + 1, help) },
    { n: 4, name: "The suggestion", lines: lines.slice(help) },
  ];
}

/** `--> src/main.rs:6:9` → file, line, column. */
export function errorLocation(output: string) {
  const m = /-->\s+(\S+):(\d+):(\d+)/.exec(output);
  if (!m) throw new Error("errorLocation: no `-->` line.");
  return { file: m[1], line: Number(m[2]), column: Number(m[3]) };
}

/** `error[E0384]: message` → code and message. */
export function errorHeadline(output: string) {
  const m = /^error\[(E\d{4})\]: (.*)$/m.exec(output);
  if (!m) throw new Error("errorHeadline: no `error[E….]:` line.");
  return { code: m[1], message: m[2] };
}
