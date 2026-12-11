/**
 * Parses what the Playground (or local rustc) prints into pieces the lesson
 * UI can show: compiler diagnostics, the program's own stderr, a panic,
 * test results, and the build noise around them. Only rustc's human format
 * exists on the Playground, so this is text parsing; the fixtures in
 * `tests/fixtures/playground` are real responses.
 */

type Diagnostic = {
  level: "error" | "warning";
  /** `E0382`, or null for errors and lints without a code. */
  code: string | null;
  message: string;
  /** Primary span (1-based; column counts characters), when rustc gave one. */
  line: number | null;
  column: number | null;
  /**
   * False when the span is in the hidden checks appended after the learner's
   * code, or outside `src/main.rs`.
   */
  inLearnerCode: boolean;
  /** rustc's snippet below the headline, unchanged (gutter, carets, notes, help). */
  snippet: string;
  /** `help:` lines, without the prefix. */
  help: string[];
  /** The text by rustc's `^^^` marker, e.g. "expected `i32`, found `()`". */
  label?: string;
  /** Our own plain-words explanation, for errors with no code to gloss. */
  hint?: string;
};

type Panic = {
  thread: string;
  message: string;
  line: number | null;
  column: number | null;
  inLearnerCode: boolean;
};

type TestStatus = "ok" | "failed" | "ignored";

type TestCase = {
  /** Full libtest name, e.g. `__checks::counts_three_words`. */
  name: string;
  /** Readable name, e.g. "counts three words". */
  title: string;
  status: TestStatus;
  /** Assertion message of a failed test, without the panic location. */
  message?: string;
  /** What the test printed before it failed. */
  printed?: string;
};

export type TestReport = {
  tests: TestCase[];
  summary: { passed: number; failed: number; ignored: number } | null;
  /** False when the summary is missing or disagrees with the test lines: show `raw`. */
  consistent: boolean;
  raw: string;
};

export type ParsedOutput = {
  /** Cargo/rustc progress and summary lines, for a collapsed build log. */
  buildLog: string;
  diagnostics: Diagnostic[];
  /** What the program wrote to stderr (panic included). */
  programStderr: string;
  panic: Panic | null;
};

const HEADER = /^(error|warning)(?:\[(E\d{4})\])?: (.*)$/;
const SPAN = /^\s*--> (.+?):(\d+):(\d+)$/;
/** The learner's file, on the Playground and in the local checker. */
const MAIN_FILE = "src/main.rs";
const UNCLOSED = /^this file contains an unclosed delimiter$/;
/** A source line in a snippet (`12 | code`) and a label line under it (`   |   - label`). */
const GUTTER = /^\s*(\d+) \| /;
const LABEL = /^(\s*\| )(\s*)[-^]+ (.*)$/;
const HELP = /^(?:\s*= )?help: (.*)$/;
/** A label line whose last marker run is the primary `^`. */
const PRIMARY_LABEL = /^\s*\|[\s|^-]*\^+ ([^\s|^-].*)$/;
const PANIC =
  /^thread '([^']*)'(?: \(\d+\))? panicked at (?:(.+?):(\d+):(\d+)|(.*?)):?$/;
const BACKTRACE_NOTE = /^note: run with `RUST_BACKTRACE=1`/;

// Cargo progress plus the closing summaries of cargo and rustc. Matched on
// whole lines so a learner's println never counts as noise.
const NOISE: RegExp[] = [
  /^\s+(Compiling|Checking|Finished|Running|Blocking|Downloading|Downloaded|Updating|Locking|Adding)\b/,
  /^error: could not compile `/,
  /^error: aborting due to /,
  /^error: test failed, to rerun pass /,
  /^warning: `[^`]+` \([^)]*\) generated \d+ warnings?/,
  /^warning: \d+ warnings? emitted$/,
  /^For more information about (?:this|an) error, try `rustc --explain/,
  /^Some errors have detailed explanations: /,
];

const RUNNING_BINARY = /^\s+Running `/;

const isNoise = (line: string) => NOISE.some((re) => re.test(line));

const linesOf = (text: string) => text.replace(/\r\n?/g, "\n").split("\n");

const trimBlank = (lines: string[]) => {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start++;
  while (end > start && lines[end - 1].trim() === "") end--;
  return lines.slice(start, end);
};

/**
 * Splits stderr into build noise, diagnostics and the program's own stderr.
 * `learnerLines` is the learner's line count when hidden checks were appended
 * (see `learnerLineCount`); spans after it are marked `inLearnerCode: false`.
 */
export function parseStderr(
  stderr: string,
  learnerLines = Number.POSITIVE_INFINITY,
): ParsedOutput {
  const lines = linesOf(stderr);
  const build: string[] = [];
  const diagnostics: Diagnostic[] = [];
  const program: string[] = [];

  // Everything after cargo's `Running target/…` line was written by the program.
  const runIndex = lines.findIndex((l) => RUNNING_BINARY.test(l));
  const compileLines = runIndex === -1 ? lines : lines.slice(0, runIndex + 1);
  if (runIndex !== -1) program.push(...lines.slice(runIndex + 1));

  for (let i = 0; i < compileLines.length; i++) {
    const line = compileLines[i];
    const header = HEADER.exec(line);
    if (isNoise(line)) {
      build.push(line);
    } else if (header) {
      // A diagnostic runs until the blank line that ends it.
      let end = i + 1;
      while (end < compileLines.length && compileLines[end].trim() !== "") {
        end++;
      }
      diagnostics.push(
        toDiagnostic(header, compileLines.slice(i + 1, end), learnerLines),
      );
      i = end;
    } else if (runIndex === -1 && line.trim() !== "") {
      // No cargo marker (recorded or local output): keep unknown lines visible.
      program.push(line);
    }
  }

  const programStderr = trimBlank(program).join("\n");
  return {
    buildLog: build.join("\n"),
    diagnostics,
    programStderr,
    panic: parsePanic(programStderr, learnerLines),
  };
}

function toDiagnostic(
  header: RegExpExecArray,
  body: string[],
  learnerLines: number,
): Diagnostic {
  const span = body.map((l) => SPAN.exec(l)).find(Boolean) ?? null;
  const inMain = span?.[1] === MAIN_FILE;
  const line = span && inMain ? Number(span[2]) : null;
  const diagnostic: Diagnostic = {
    level: header[1] as Diagnostic["level"],
    code: header[2] ?? null,
    message: header[3],
    line,
    column: span && inMain ? Number(span[3]) : null,
    inLearnerCode: span ? line !== null && line <= learnerLines : true,
    snippet: body.join("\n"),
    help: body.flatMap((l) => {
      const m = HELP.exec(l);
      return m ? [m[1]] : [];
    }),
    label: body.map((l) => PRIMARY_LABEL.exec(l)?.[1]).find(Boolean),
  };
  // A missing `}` in learner code swallows the checks appended after it, so
  // rustc points at the end of the file; point at the learner's brace instead.
  if (UNCLOSED.test(diagnostic.message)) {
    const open = openDelimiter(body, learnerLines);
    if (open) Object.assign(diagnostic, open, { inLearnerCode: true });
    diagnostic.hint =
      "A `{`, `(` or `[` is never closed. Check that every opening bracket has a matching closing one.";
  }
  return diagnostic;
}

/** Where rustc's labels say the unclosed delimiter is, within learner code. */
function openDelimiter(body: string[], learnerLines: number) {
  let current: number | null = null;
  const labels: { line: number; column: number; text: string }[] = [];
  for (const l of body) {
    const gutter = GUTTER.exec(l);
    if (gutter) {
      current = Number(gutter[1]);
      continue;
    }
    const label = LABEL.exec(l);
    if (label && current !== null && current <= learnerLines) {
      labels.push({
        line: current,
        column: label[2].length + 1,
        text: label[3],
      });
    }
  }
  // rustc's guess at the brace that lost its partner beats the outermost one.
  const pick =
    labels.find((x) => x.text.includes("might not be properly closed")) ??
    labels.find((x) => x.text.includes("unclosed delimiter"));
  return pick ? { line: pick.line, column: pick.column } : null;
}

function parsePanic(text: string, learnerLines: number): Panic | null {
  const lines = linesOf(text);
  const at = lines.findIndex((l) => PANIC.test(l));
  if (at === -1) return null;
  const m = PANIC.exec(lines[at]) as RegExpExecArray;
  const message: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (BACKTRACE_NOTE.test(l)) break;
    message.push(l);
  }
  // Panics inside the standard library carry a /rustc/… path, not ours.
  const inMain = m[2] === MAIN_FILE;
  const line = inMain ? Number(m[3]) : null;
  return {
    thread: m[1],
    message: trimBlank(message).join("\n"),
    line,
    column: inMain ? Number(m[4]) : null,
    inLearnerCode: line !== null && line <= learnerLines,
  };
}

/** Learner-facing stderr: diagnostics and program output, no build noise. */
export function visibleStderr(stderr: string): string {
  const lines = linesOf(stderr);
  const runIndex = lines.findIndex((l) => RUNNING_BINARY.test(l));
  const kept = lines.filter(
    (l, i) => (runIndex !== -1 && i > runIndex) || !isNoise(l),
  );
  return trimBlank(kept).join("\n");
}

const TEST_LINE =
  /^test (\S+)(?: - should panic)? \.\.\. (ok|FAILED|ignored)\b/;
const FAILURE_HEADER = /^---- (\S+) stdout ----$/;
const SUMMARY =
  /^test result: (?:ok|FAILED)\. (\d+) passed; (\d+) failed; (\d+) ignored;/;

/** `__checks::counts_three_words` → "counts three words". */
export function humanTestName(name: string): string {
  return (name.split("::").at(-1) ?? name).replace(/_+/g, " ").trim();
}

/** libtest's stdout → one entry per test, in the order libtest printed them. */
export function parseTestOutput(stdout: string): TestReport {
  const lines = linesOf(stdout);
  const tests: TestCase[] = [];
  const byName = new Map<string, TestCase>();
  let summary: TestReport["summary"] = null;

  for (const line of lines) {
    const t = TEST_LINE.exec(line);
    if (t) {
      const status: TestStatus =
        t[2] === "ok" ? "ok" : t[2] === "FAILED" ? "failed" : "ignored";
      const test = { name: t[1], title: humanTestName(t[1]), status };
      tests.push(test);
      byName.set(test.name, test);
      continue;
    }
    const s = SUMMARY.exec(line);
    if (s) {
      summary = {
        passed: Number(s[1]),
        failed: Number(s[2]),
        ignored: Number(s[3]),
      };
    }
  }

  // Failure blocks run from `---- name stdout ----` to the next block or `failures:`.
  for (let i = 0; i < lines.length; i++) {
    const header = FAILURE_HEADER.exec(lines[i]);
    if (!header) continue;
    let end = i + 1;
    while (
      end < lines.length &&
      !FAILURE_HEADER.test(lines[end]) &&
      lines[end] !== "failures:"
    ) {
      end++;
    }
    const block = lines.slice(i + 1, end);
    const test = byName.get(header[1]);
    if (test) {
      const panicAt = block.findIndex((l) => PANIC.test(l));
      const printed = trimBlank(
        panicAt === -1 ? block : block.slice(0, panicAt),
      ).join("\n");
      const panic = parsePanic(
        block.join("\n"),
        Number.POSITIVE_INFINITY,
      )?.message;
      if (panic) test.message = panic;
      if (printed && panicAt !== -1) test.printed = printed;
    }
    i = end - 1;
  }

  const count = (status: TestStatus) =>
    tests.filter((t) => t.status === status).length;
  const consistent =
    summary !== null &&
    summary.passed === count("ok") &&
    summary.failed === count("failed") &&
    summary.ignored === count("ignored");

  return { tests, summary, consistent, raw: stdout };
}

const normaliseStdout = (text: string) =>
  linesOf(text)
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

export type StdoutComparison = {
  ok: boolean;
  actual: string;
  expected: string;
  /** 1-based first line that differs, or null when they match. */
  firstDifference: number | null;
};

/** check="stdout": trimmed output, trailing spaces and CRLF ignored. */
export function compareStdout(
  actual: string,
  expected: string,
): StdoutComparison {
  const a = normaliseStdout(actual);
  const e = normaliseStdout(expected);
  if (a === e) {
    return { ok: true, actual: a, expected: e, firstDifference: null };
  }
  const al = a.split("\n");
  const el = e.split("\n");
  let i = 0;
  while (i < al.length && i < el.length && al[i] === el[i]) i++;
  return { ok: false, actual: a, expected: e, firstDifference: i + 1 };
}
