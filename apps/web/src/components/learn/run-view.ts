/**
 * Turns a Playground result into what the lesson shows: one status sentence
 * (also announced) and the pieces of the result panel. Pure, so every state
 * in the UX table has a test.
 */
import { errorDocUrl, glossFor, glossForMessage } from "./runner/glosses";
import {
  compareStdout,
  type ParsedOutput,
  parseStderr,
  parseTestOutput,
  type StdoutComparison,
} from "./runner/output";
import type { RecordedOutput, RunResult } from "./runner/playground";
import { RUST_VERSION } from "./rust-version";
import { tutorRules } from "./tutor-prompt";

type Diagnostic = ParsedOutput["diagnostics"][number];
type Panic = NonNullable<ParsedOutput["panic"]>;

export type DiagnosticView = {
  code: string | null;
  message: string;
  /** rustc's primary label, when it adds to the message. */
  label?: string;
  /** Learner line the error points at, when it is in their code. */
  line: number | null;
  column: number | null;
  /** Plain-words explanation: a gloss for the code, or the parser's own hint. */
  gloss?: string;
  /**
   * rustc's snippet, with `src/main.rs:5:20` read as `line 5, column 20`,
   * minus the `help:` sections, which are lifted into `help`.
   */
  snippet: string;
  help: HelpView[];
  docUrl?: string;
};

/** One `help:` from rustc, with the code it suggests (gutter and `+++` kept). */
type HelpView = { text: string; code: string };

export type TestRow = {
  name: string;
  title: string;
  status: "passed" | "failed" | "ignored" | "not-run";
  /** Assertion text when it isn't an `assert_eq!` this can label. */
  message?: string;
  /** `assert_eq!(actual, expected)` in the lessons, so left is theirs. */
  actual?: string;
  expected?: string;
  printed?: string;
};

export type RunView =
  | {
      kind: "ran";
      stdout: string;
      warnings: DiagnosticView[];
      /** Program stderr that isn't a panic (eprintln!). */
      stderr: string;
    }
  | {
      kind: "compile-error";
      errors: DiagnosticView[];
      warnings: DiagnosticView[];
      /** The first error is the one this block or exercise is about. */
      expected: boolean;
      /** The hidden checks can't find something the learner hasn't written. */
      missing?: string;
    }
  | {
      kind: "panic";
      stdout: string;
      message: string;
      line: number | null;
      exitDetail: string;
      /** False when it exited with an error without panicking. */
      panicked: boolean;
    }
  | {
      kind: "tests";
      rows: TestRow[];
      passed: number;
      /** libtest's output when the report can't be trusted. */
      raw?: string;
      warnings: DiagnosticView[];
    }
  | {
      kind: "stdout-check";
      comparison: StdoutComparison;
      warnings: DiagnosticView[];
    }
  | { kind: "timeout"; stdout: string }
  | { kind: "output-limit" }
  | {
      kind: "unreachable";
      reason: Extract<RunResult, { kind: "unreachable" }>["reason"];
      offline: boolean;
      detail?: string;
    };

export type RunOutcome = {
  view: RunView;
  /** One short sentence for the action bar and the live region. */
  status: string;
  /** For Check: passed, or failed (any learner-caused result counts as an attempt). */
  check?: "passed" | "failed";
  /** Build log and raw stderr, always one click away. */
  raw: string;
  recorded?: string;
};

export type RunContext = {
  mode: "run" | "check";
  /** How an Exercise checks; absent for a Playground. */
  check?: "tests" | "stdout";
  expectedStdout?: string;
  /** Test names to list as "not run" when the checks didn't run. */
  testNames?: string[];
  /** Lines of learner code; spans past it are in the hidden checks. */
  learnerLines: number;
  /** The error code the block is meant to fail with. */
  expect?: string;
  elapsedMs?: number;
  offline?: boolean;
};

/** Where a failed stdout check goes wrong, in words. */
export function stdoutDifference(c: StdoutComparison): string {
  const n = c.firstDifference ?? 1;
  const mine = c.actual === "" ? 0 : c.actual.split("\n").length;
  const theirs = c.expected.split("\n").length;
  if (mine === 0) return "Your program printed nothing.";
  if (n > mine) return `Your output stops after line ${mine}.`;
  if (n > theirs) return `Your output goes on after line ${theirs}.`;
  return `Line ${n} is the first that differs.`;
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const seconds = (ms: number) =>
  `${(ms / 1000).toFixed(1).replace(/\.0$/, "")} s`;

const HELP_LINE = /^(?:\s*= )?help: (.*)$/;
const GUTTER = /^\s*(?:\d+\s*)?\|/;
const EMPTY_GUTTER = /^\s*\|\s*$/;

/** Trims the bare `|` lines rustc puts around a code excerpt. */
function trimGutter(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && EMPTY_GUTTER.test(lines[start])) start++;
  while (end > start && EMPTY_GUTTER.test(lines[end - 1])) end--;
  return lines.slice(start, end);
}

/**
 * Takes each `help:` and the code excerpt under it out of the snippet, so
 * the suggestion is shown once, with its code, under "The compiler suggests".
 */
function splitHelp(snippet: string): { snippet: string; help: HelpView[] } {
  const lines = snippet.split("\n");
  const rest: string[] = [];
  const help: HelpView[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = HELP_LINE.exec(lines[i]);
    if (!m) {
      rest.push(lines[i]);
      continue;
    }
    const code: string[] = [];
    while (i + 1 < lines.length && GUTTER.test(lines[i + 1]))
      code.push(lines[++i]);
    help.push({ text: m[1], code: trimGutter(code).join("\n") });
  }
  while (rest.length > 0 && EMPTY_GUTTER.test(rest.at(-1) ?? "")) rest.pop();
  return { snippet: rest.join("\n"), help };
}

function diagnosticView(d: Diagnostic): DiagnosticView {
  const line = d.inLearnerCode ? d.line : null;
  const { snippet, help } = splitHelp(
    d.snippet.replace(
      /^(\s*--> )src\/main\.rs:(\d+):(\d+)$/gm,
      "$1line $2, column $3",
    ),
  );
  return {
    code: d.code,
    message: d.message,
    label: d.label && !d.message.includes(d.label) ? d.label : undefined,
    line,
    column: line === null ? null : d.column,
    gloss: (d.code ? glossFor(d.code) : glossForMessage(d.message)) ?? d.hint,
    snippet,
    help,
    docUrl: d.code ? errorDocUrl(d.code) : undefined,
  };
}

const ASSERT_EQ =
  /^assertion `left == right` failed(?::\s*(.*))?\n\s*left: ([\s\S]*?)\n\s*right: ([\s\S]*)$/;

function testRow(test: ReturnType<typeof parseTestOutput>["tests"][number]) {
  const row: TestRow = {
    name: test.name,
    title: test.title,
    status:
      test.status === "ok"
        ? "passed"
        : test.status === "failed"
          ? "failed"
          : "ignored",
  };
  if (test.printed) row.printed = test.printed;
  const m = test.message ? ASSERT_EQ.exec(test.message) : null;
  if (m) {
    row.actual = m[2].trim();
    row.expected = m[3].trim();
    if (m[1]) row.message = m[1].trim();
  } else if (test.message) {
    row.message = test.message;
  }
  return row;
}

const humanName = (name: string) => name.replace(/_+/g, " ").trim();

const notRunRows = (names: string[] = []): TestRow[] =>
  names.map((name) => ({ name, title: humanName(name), status: "not-run" }));

/** "cannot find function `count_words` in this scope" → `count_words`. */
const MISSING =
  /^cannot find (?:function|value|type|struct|macro|trait) `([^`]+)`/;

const FALLBACK_STATUS: Record<
  Extract<RunResult, { kind: "unreachable" }>["reason"],
  string
> = {
  network: "Could not reach the Rust Playground",
  "rate-limited": "The playground is busy. It is a free, shared service.",
  "client-timeout": "No answer after 20 seconds",
  server: "The playground returned an error",
  disabled: "Running code on this page is switched off for now",
};

/** `null` for a cancelled run: the caller shows nothing new. */
export function runOutcome(
  result: RunResult,
  ctx: RunContext,
): RunOutcome | null {
  if (result.kind === "cancelled") return null;
  if (result.kind === "timeout") {
    return {
      view: { kind: "timeout", stdout: "" },
      status: "Your program ran too long and was stopped",
      check: ctx.mode === "check" ? "failed" : undefined,
      raw: "",
    };
  }
  if (result.kind === "output-limit") {
    return {
      view: { kind: "output-limit" },
      status: "Your program printed too much and was stopped",
      check: ctx.mode === "check" ? "failed" : undefined,
      raw: "",
    };
  }
  if (result.kind === "unreachable") {
    const offline = result.reason === "network" && ctx.offline === true;
    return {
      view: {
        kind: "unreachable",
        reason: result.reason,
        offline,
        detail: result.detail,
      },
      status: offline ? "You are offline" : FALLBACK_STATUS[result.reason],
      raw: result.detail ?? "",
    };
  }

  const parsed = parseStderr(result.stderr, ctx.learnerLines);
  // stderr already holds the cargo lines, so showing the build log too would repeat them.
  const raw = result.stderr;
  const errors = parsed.diagnostics
    .filter((d) => d.level === "error")
    .map(diagnosticView);
  const warnings = parsed.diagnostics
    .filter((d) => d.level === "warning")
    .map(diagnosticView);
  const ran =
    ctx.elapsedMs === undefined ? "Ran" : `Ran in ${seconds(ctx.elapsedMs)}`;
  const warned = warnings.length
    ? ` · ${plural(warnings.length, "warning")}`
    : "";
  const isCheck = ctx.mode === "check";

  if (result.kind === "compile-error") {
    const first = errors[0];
    const where = first?.line ? ` on line ${first.line}` : "";
    const expected = !isCheck && !!ctx.expect && first?.code === ctx.expect;
    const inChecks = isCheck && ctx.check === "tests" && first?.line === null;
    const missing =
      inChecks && first ? MISSING.exec(first.message)?.[1] : undefined;
    let status: string;
    if (expected) {
      status = `Did not compile, as expected: ${first.code}${where}`;
    } else if (missing) {
      status = `The checks could not find \`${missing}\``;
    } else if (isCheck) {
      status =
        ctx.check === "stdout"
          ? "Could not compare the output: the code does not compile yet"
          : "Could not run the checks: the code does not compile yet";
    } else {
      status =
        errors.length > 1
          ? `Did not compile: ${errors.length} errors, the first${where}`
          : `Did not compile: 1 error${where}`;
    }
    return {
      view: {
        kind: "compile-error",
        errors,
        warnings,
        expected,
        ...(missing ? { missing } : {}),
      },
      status,
      check: isCheck ? "failed" : undefined,
      raw,
    };
  }

  if (isCheck && ctx.check === "tests") {
    const report = parseTestOutput(result.stdout);
    if (result.kind === "success" || result.kind === "test-failure") {
      // In the author's order, not libtest's alphabetical one.
      const order = (r: TestRow) => {
        const i = ctx.testNames?.indexOf(r.name.split("::").at(-1) ?? "");
        return i === undefined || i < 0 ? Number.MAX_SAFE_INTEGER : i;
      };
      const rows = report.tests
        .map(testRow)
        .sort((a, b) => order(a) - order(b));
      const passed = rows.filter((r) => r.status === "passed").length;
      const trusted = report.consistent && rows.length > 0;
      const allPass =
        trusted && rows.every((r) => r.status !== "failed") && passed > 0;
      return {
        view: {
          kind: "tests",
          rows: trusted ? rows : notRunRows(ctx.testNames),
          passed,
          ...(trusted ? {} : { raw: report.raw }),
          warnings,
        },
        status: !trusted
          ? "Could not read the check results"
          : allPass
            ? `All ${plural(rows.length, "check")} pass`
            : `${passed} of ${plural(rows.length, "check")} pass`,
        check: allPass ? "passed" : "failed",
        raw: [raw, result.stdout].filter(Boolean).join("\n\n"),
      };
    }
  }

  if (result.kind === "runtime-error" || result.kind === "test-failure") {
    const panic: Panic | null = parsed.panic;
    const line = panic?.inLearnerCode ? panic.line : null;
    return {
      view: {
        kind: "panic",
        stdout: result.stdout,
        message: panic?.message || parsed.programStderr,
        line,
        exitDetail: result.kind === "runtime-error" ? result.exitDetail : "",
        panicked: !!panic,
      },
      status: panic
        ? `Compiled, then stopped while running${line ? ` (line ${line})` : ""}`
        : "Compiled, then exited with an error",
      check: isCheck ? "failed" : undefined,
      raw,
    };
  }

  // success
  if (isCheck && ctx.check === "stdout") {
    const comparison = compareStdout(result.stdout, ctx.expectedStdout ?? "");
    return {
      view: { kind: "stdout-check", comparison, warnings },
      status: comparison.ok
        ? "Your output matches"
        : `Not yet. ${stdoutDifference(comparison)}`,
      check: comparison.ok ? "passed" : "failed",
      raw,
    };
  }
  return {
    view: {
      kind: "ran",
      stdout: result.stdout,
      warnings,
      stderr: parsed.programStderr,
    },
    status: `${ran}${warned}`,
    raw,
  };
}

/** Why a check didn't pass, in a word, for the `course_answer` event. */
export type CheckFailure =
  "compile" | "output" | "tests" | "stopped" | "timeout" | "output-limit";

export function checkFailure(view: RunView): CheckFailure | undefined {
  switch (view.kind) {
    case "compile-error":
      return "compile";
    case "stdout-check":
      return "output";
    case "tests":
      return "tests";
    case "panic":
      return "stopped";
    case "timeout":
    case "output-limit":
      return view.kind;
    default:
      return undefined;
  }
}

/** A recorded output (`outputs.json`) as the result the Playground would give. */
export function recordedResult(recorded: RecordedOutput): RunResult {
  const ran = { stdout: recorded.stdout, stderr: recorded.stderr };
  if (recorded.success) return { kind: "success", ...ran };
  if (/^error(\[E\d{4}\])?: /m.test(recorded.stderr)) {
    return { kind: "compile-error", ...ran };
  }
  if (/^test result: FAILED\./m.test(recorded.stdout)) {
    return { kind: "test-failure", ...ran };
  }
  return { kind: "runtime-error", exitDetail: "", ...ran };
}

const fence = (lang: string, body: string) =>
  [`\`\`\`${lang}`, body.replace(/\n$/, ""), "```"].join("\n");

/**
 * The prompt "Ask AI" copies: rules first, then the task, the code, and
 * what went wrong. `outcome` must belong to `code` (not a stale result);
 * an error outside the learner's code (in the hidden checks) is left out.
 * Never the tests or the solution.
 */
export function errorTutorPrompt(input: {
  code: string;
  check?: "tests" | "stdout";
  expectedStdout?: string;
  testNames?: string[];
  outcome?: RunOutcome | null;
}): string {
  const view = input.outcome?.view;
  const error =
    view?.kind === "compile-error" && view.errors[0]?.line != null
      ? view.errors[0]
      : null;
  const parts = [
    "I'm learning Rust (I know Python) and I'm stuck on an exercise. Please act as a tutor:",
    error
      ? "- Explain what the error means and where to look, in plain words."
      : "- Help me see why my result doesn't match yet and where to look, in plain words.",
    ...tutorRules(RUST_VERSION),
  ];
  if (input.check === "stdout" && input.expectedStdout !== undefined) {
    parts.push(
      "",
      "The task: make the program print exactly this:",
      fence("text", input.expectedStdout),
    );
  } else if (input.check === "tests" && input.testNames?.length) {
    parts.push(
      "",
      `The task: make these checks pass: ${input.testNames.map((n) => n.replace(/_+/g, " ").trim()).join("; ")}.`,
    );
  }
  parts.push("", "My code:", fence("rust", input.code));

  if (error) {
    parts.push(
      "",
      "The compiler says:",
      fence(
        "text",
        `error${error.code ? `[${error.code}]` : ""}: ${error.message}\n${error.snippet}`,
      ),
    );
  } else if (view?.kind === "tests") {
    const failed = view.rows.find((r) => r.status === "failed");
    parts.push("", "It compiles, but my checks don't pass yet.");
    if (failed) {
      parts.push(`The first failing check: ${failed.title}.`);
      if (failed.actual !== undefined && failed.expected !== undefined) {
        parts.push(
          `My result: ${failed.actual}`,
          `Expected: ${failed.expected}`,
        );
      } else if (failed.message) {
        parts.push(fence("text", failed.message));
      }
    }
  } else if (view?.kind === "stdout-check" && !view.comparison.ok) {
    const n = view.comparison.firstDifference ?? 1;
    const line = (text: string) => text.split("\n")[n - 1] ?? "(nothing)";
    parts.push(
      "",
      "It runs, but my output doesn't match yet.",
      `The first different line is line ${n}.`,
      `My output: ${line(view.comparison.actual)}`,
      `Expected: ${line(view.comparison.expected)}`,
    );
  } else if (view?.kind === "panic") {
    parts.push(
      "",
      view.panicked
        ? "It compiles, then stops while running:"
        : "It compiles, then exits with an error:",
      fence("text", view.message),
    );
  } else if (input.check === "stdout") {
    parts.push("", "My output doesn't match yet.");
  } else if (input.check === "tests") {
    parts.push("", "My checks don't pass yet.");
  }
  return parts.join("\n");
}
