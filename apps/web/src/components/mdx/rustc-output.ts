/**
 * rustc's terminal colours for compiler output shown as text. One line
 * tokenizer for both places it appears: a lesson's ```text listing (through
 * the Shiki transformer) and the run panel's compiler output.
 */

export type RustcKind =
  "error" | "warning" | "message" | "gutter" | "primary" | "secondary" | "note";

export type RustcPart = { text: string; kind?: RustcKind };

/**
 * `color` is a site token for Shiki's inline styles; `className` the same
 * look as utilities, for React.
 */
export const RUSTC_STYLE: Record<
  RustcKind,
  { color?: string; bold?: boolean; className: string }
> = {
  error: {
    color: "--site-danger",
    bold: true,
    className: "font-bold text-site-danger",
  },
  warning: {
    color: "--site-accent-text",
    bold: true,
    className: "font-bold text-site-accent-text",
  },
  message: { bold: true, className: "font-bold" },
  gutter: { color: "--site-info", className: "text-site-info" },
  primary: { color: "--site-danger", className: "text-site-danger" },
  secondary: { color: "--site-info", className: "text-site-info" },
  note: { bold: true, className: "font-bold" },
};

/** Text that opens the way a rustc diagnostic does. */
export function isRustcOutput(text: string): boolean {
  return /^(error|warning)(\[E\d+\])?:/.test(text);
}

const part = (text: string, kind?: RustcKind): RustcPart[] =>
  text ? [{ text, kind }] : [];

/**
 * The marks under a source line: `^^^` (primary), `---` (secondary), `|`
 * connectors and `+++` suggestions, then the label. The label takes the
 * colour of the last mark before it; one on a line of its own belongs to a
 * secondary mark above.
 */
function annotation(rest: string): RustcPart[] {
  const [, marks = "", label = ""] =
    rest.match(/^([\s^\-|_/\\+~]*)(.*)$/) ?? [];
  const out: RustcPart[] = [];
  let last: RustcKind = "secondary";
  for (const [run] of marks.matchAll(/\^+|-+|[|_/\\]+|[+~]+|\s+/g)) {
    if (run[0] === "^") last = "primary";
    else if (run[0] === "-") last = "secondary";
    const kind = /^[\s+~]/.test(run)
      ? undefined
      : run[0] === "^"
        ? "primary"
        : "secondary";
    out.push({ text: run, kind });
  }
  return [...out, ...part(label, last)];
}

/** One line of compiler output, split into coloured parts. */
export function rustcLine(line: string): RustcPart[] {
  const head = line.match(/^(error|warning)(\[E\d+\])?(:.*)$/);
  if (head) {
    const [, word, code = "", message] = head;
    return [
      { text: word + code, kind: word as "error" | "warning" },
      { text: message, kind: "message" },
    ];
  }
  const sub = line.match(/^(\s*)(=\s*)?(note|help)(:.*)$/);
  if (sub && (sub[1] === "" || sub[2])) {
    const [, indent, equals = "", word, message] = sub;
    return [
      ...part(indent),
      ...part(equals, "gutter"),
      { text: `${word}:`, kind: "note" },
      ...part(message.slice(1)),
    ];
  }
  const arrow = line.match(/^(\s*)(-->|:::)(.*)$/);
  if (arrow) {
    return [
      ...part(arrow[1]),
      { text: arrow[2], kind: "gutter" },
      ...part(arrow[3]),
    ];
  }
  // `12 | code`, `   | marks`, and a suggestion's `12 + code` / `12 - code`.
  const gutter = line.match(/^(\s*(\d+)?\s*)([|+-])( .*)?$/);
  if (gutter && (gutter[3] === "|" || gutter[2])) {
    const [, number, digits, bar, rest = ""] = gutter;
    if (bar !== "|") {
      return [{ text: number, kind: "gutter" }, { text: bar + rest }];
    }
    return [
      { text: number + bar, kind: "gutter" },
      ...(digits ? part(rest) : annotation(rest)),
    ];
  }
  return part(line);
}
