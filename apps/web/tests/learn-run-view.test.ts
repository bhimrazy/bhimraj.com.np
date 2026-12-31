import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkFailure,
  errorTutorPrompt,
  recordedResult,
  type RunContext,
  type RunOutcome,
  runOutcome,
  stdoutDifference,
} from "@/components/learn/run-view";
import { learnerLineCount, testNames } from "@/components/learn/runner/harness";
import { compareStdout } from "@/components/learn/runner/output";
import {
  classifyResponse,
  type RunResult,
} from "@/components/learn/runner/playground";
import { draftRev } from "@/components/learn/use-draft";

// Real /execute responses (see learn-runner.test.ts).
type Fixture = {
  learnerCode: string;
  testsFence: string | null;
  status: number;
  body: Record<string, unknown>;
};
const dir = new URL("./fixtures/playground/", import.meta.url);
const fixture = (name: string): Fixture =>
  JSON.parse(readFileSync(new URL(`${name}.json`, dir), "utf8"));

function outcome(
  name: string,
  ctx: Partial<RunContext> = {},
): { out: RunOutcome; f: Fixture } {
  const f = fixture(name);
  const result = classifyResponse(f.status, f.body);
  const out = runOutcome(result, {
    mode: f.testsFence ? "check" : "run",
    learnerLines: learnerLineCount(f.learnerCode),
    ...(f.testsFence && {
      check: "tests" as const,
      testNames: testNames(f.testsFence),
    }),
    ...ctx,
  });
  if (!out) throw new Error("no outcome");
  return { out, f };
}

describe("runOutcome", () => {
  it("success: stdout and the time it took", () => {
    const { out } = outcome("hello-ok", { elapsedMs: 1840 });
    expect(out.status).toBe("Ran in 1.8 s");
    expect(out.view).toMatchObject({ kind: "ran" });
    expect(out.view.kind === "ran" && out.view.stdout).toContain("Hello");
    expect(out.check).toBeUndefined();
  });

  it("a reused result has no time", () => {
    expect(outcome("hello-ok").out.status).toBe("Ran");
  });

  it("warnings are counted, never shown as errors", () => {
    const { out } = outcome("warning-unused", { elapsedMs: 1000 });
    expect(out.status).toMatch(/^Ran in 1 s · \d+ warnings?$/);
    expect(out.view.kind === "ran" && out.view.warnings.length).toBeGreaterThan(
      0,
    );
  });

  it("compile error: first error, line, gloss, readable span", () => {
    const { out } = outcome("compile-error-e0382");
    expect(out.view.kind).toBe("compile-error");
    if (out.view.kind !== "compile-error") return;
    const [first] = out.view.errors;
    expect(first.code).toBe("E0382");
    expect(first.gloss).toBeTruthy();
    expect(first.docUrl).toBe(
      "https://doc.rust-lang.org/error_codes/E0382.html",
    );
    expect(first.snippet).toMatch(/--> line \d+, column \d+/);
    expect(first.snippet).not.toContain("src/main.rs");
    expect(out.status).toBe(`Did not compile: 1 error on line ${first.line}`);
    expect(out.view.expected).toBe(false);
  });

  it("raw output shows each cargo line once", () => {
    const { out } = outcome("compile-error-e0382");
    const lines = out.raw.split("\n").filter((l) => l.trim());
    expect(lines.filter((l) => /^\s+Compiling /.test(l))).toHaveLength(1);
    expect(
      lines.filter((l) => l.startsWith("error: could not compile")),
    ).toHaveLength(1);
  });

  it("lifts each help, with the code it suggests, out of the snippet", () => {
    const { out } = outcome("compile-error-e0384");
    if (out.view.kind !== "compile-error") throw new Error("not an error");
    const [first] = out.view.errors;
    expect(first.help).toEqual([
      {
        text: "consider making this binding mutable",
        code: "2 |     let mut count = 0;\n  |         +++",
      },
    ]);
    expect(first.snippet).not.toContain("help:");
    expect(first.snippet).not.toContain("let mut");
    expect(first.snippet).toMatch(/cannot assign twice to immutable variable$/);
  });

  it("several errors: says how many, first first", () => {
    const { out } = outcome("multiple-errors");
    expect(out.status).toMatch(/^Did not compile: \d+ errors, the first/);
  });

  it("an expected error is framed as the point of the block", () => {
    const { out } = outcome("compile-error-e0384", { expect: "E0384" });
    expect(out.view).toMatchObject({ kind: "compile-error", expected: true });
    expect(out.status).toMatch(/^Did not compile, as expected: E0384/);
    // A different code is still an ordinary error.
    const other = outcome("compile-error-e0384", { expect: "E0308" }).out;
    expect(other.view).toMatchObject({ expected: false });
  });

  it("panic: stopped while running, line in learner code", () => {
    const { out } = outcome("panic-main");
    expect(out.view).toMatchObject({ kind: "panic", panicked: true });
    expect(out.status).toMatch(/^Compiled, then stopped while running/);
  });

  it("an exit with an error that isn't a panic says so", () => {
    const out = runOutcome(
      {
        kind: "runtime-error",
        exitDetail: "exit status: 1",
        stdout: "",
        stderr: "",
      },
      { mode: "run", learnerLines: 3 },
    );
    expect(out?.view).toMatchObject({ kind: "panic", panicked: false });
    expect(out?.status).toBe("Compiled, then exited with an error");
  });

  it("a panic inside std has no editor line", () => {
    const { out } = outcome("panic-in-std");
    expect(out.view.kind === "panic" && out.view.line).toBeNull();
  });

  it("timeout and output flood", () => {
    expect(outcome("timeout-loop").out.status).toBe(
      "Your program ran too long and was stopped",
    );
    expect(outcome("output-flood").out.view.kind).toBe("output-limit");
  });

  it("tests: all pass", () => {
    const { out } = outcome("tests-pass");
    expect(out.check).toBe("passed");
    expect(out.status).toMatch(/^All \d+ checks? pass$/);
  });

  it("tests: failures carry your result and the expected value", () => {
    const { out } = outcome("tests-fail");
    expect(out.check).toBe("failed");
    expect(out.status).toMatch(/^\d+ of \d+ checks pass$/);
    if (out.view.kind !== "tests") throw new Error(out.view.kind);
    const failed = out.view.rows.find((r) => r.status === "failed");
    expect(failed?.actual).toBeDefined();
    expect(failed?.expected).toBeDefined();
  });

  it("tests: rows follow the author's order", () => {
    const f = fixture("tests-fail");
    const names = testNames(f.testsFence ?? "");
    const { out } = outcome("tests-fail", { testNames: [...names].reverse() });
    if (out.view.kind !== "tests") throw new Error(out.view.kind);
    expect(out.view.rows.map((r) => r.name.split("::").at(-1))).toEqual(
      [...names].reverse(),
    );
  });

  it("tests: the checks can't find a renamed function", () => {
    const { out } = outcome("tests-renamed-fn");
    expect(out.status).toBe("The checks could not find `count_words`");
    expect(out.view).toMatchObject({
      kind: "compile-error",
      missing: "count_words",
    });
    expect(out.check).toBe("failed");
  });

  it("tests: code that doesn't compile never reaches the checks", () => {
    const { out } = outcome("tests-unclosed-brace");
    expect(out.view.kind).toBe("compile-error");
    expect(out.status).toBe(
      "Could not run the checks: the code does not compile yet",
    );
  });

  it("stdout check on code that doesn't compile talks about the output", () => {
    const { out } = outcome("compile-error-e0382", {
      mode: "check",
      check: "stdout",
      expectedStdout: "x",
    });
    expect(out.status).toBe(
      "Could not compare the output: the code does not compile yet",
    );
  });

  it("stdout check: match and first difference", () => {
    const ok = outcome("hello-ok", {
      mode: "check",
      check: "stdout",
      expectedStdout: "Hello, world!\n",
    }).out;
    expect(ok.check).toBe("passed");
    expect(ok.status).toBe("Your output matches");
    const bad = outcome("hello-ok", {
      mode: "check",
      check: "stdout",
      expectedStdout: "Hello, world!\nmore",
    }).out;
    expect(bad.check).toBe("failed");
    expect(bad.status).toBe("Not yet. Your output stops after line 1.");
  });

  it("stdout check: says how the output differs", () => {
    const say = (actual: string, expected: string) =>
      stdoutDifference(compareStdout(actual, expected));
    expect(say("a\nx", "a\nb")).toBe("Line 2 is the first that differs.");
    expect(say("a", "a\nb\nc")).toBe("Your output stops after line 1.");
    expect(say("a\nb\nc", "a")).toBe("Your output goes on after line 1.");
    expect(say("", "a")).toBe("Your program printed nothing.");
  });

  it("the headline carries rustc's label, which the snippet may scroll away", () => {
    const { out } = outcome("multiple-errors");
    if (out.view.kind !== "compile-error") throw new Error("not an error");
    expect(out.view.errors[0]).toMatchObject({
      message: "mismatched types",
      label: "expected `i32`, found `&str`",
    });
  });

  it("an error with no code is glossed by its message", () => {
    const stderr = [
      "   Compiling playground v0.0.1 (/playground)",
      "error: invalid format string: expected `}`, found `+`",
      " --> src/main.rs:4:21",
      "  |",
      '4 |     println!("{n + 1}");',
      "  |               -   ^ expected `}` in format string",
      "  |               |",
      "  |               because of this opening brace",
      "",
      'error: could not compile `playground` (bin "playground") due to 1 previous error',
    ].join("\n");
    const out = runOutcome(
      { kind: "compile-error", stdout: "", stderr },
      { mode: "run", learnerLines: 6 },
    );
    if (out?.view.kind !== "compile-error") throw new Error("not an error");
    const [first] = out.view.errors;
    expect(first.code).toBeNull();
    expect(first.gloss).toContain("let next = n + 1;");
    expect(first.label).toBe("expected `}` in format string");
  });

  it("a plain Run of an exercise is never judged", () => {
    const { out } = outcome("hello-ok", { mode: "run", check: undefined });
    expect(out.check).toBeUndefined();
  });

  it("unreachable says what happened and isn't a failed check", () => {
    const ctx: RunContext = { mode: "check", learnerLines: 3 };
    const network: RunResult = { kind: "unreachable", reason: "network" };
    expect(runOutcome(network, ctx)?.status).toBe(
      "Could not reach the Rust Playground",
    );
    expect(runOutcome(network, { ...ctx, offline: true })?.status).toBe(
      "You are offline",
    );
    expect(runOutcome(network, ctx)?.check).toBeUndefined();
    expect(
      runOutcome({ kind: "unreachable", reason: "rate-limited" }, ctx)?.status,
    ).toMatch(/busy/);
  });

  it("a cancelled run shows nothing", () => {
    expect(
      runOutcome({ kind: "cancelled" }, { mode: "run", learnerLines: 1 }),
    ).toBeNull();
  });
});

describe("checkFailure", () => {
  it("tells code that doesn't compile from code with the wrong result", () => {
    const wrong = compareStdout("1 too", "3 the");
    expect(
      checkFailure({ kind: "stdout-check", comparison: wrong, warnings: [] }),
    ).toBe("output");
    expect(
      checkFailure({
        kind: "compile-error",
        errors: [],
        warnings: [],
        expected: false,
      }),
    ).toBe("compile");
  });
});

describe("recordedResult", () => {
  it("maps recorded outputs onto the runner's kinds", () => {
    const base = { stdout: "", stderr: "", rustVersion: "1.100.1" };
    expect(recordedResult({ ...base, success: true }).kind).toBe("success");
    expect(
      recordedResult({
        ...base,
        success: false,
        stderr: "error[E0384]: cannot assign twice",
      }).kind,
    ).toBe("compile-error");
    expect(
      recordedResult({
        ...base,
        success: false,
        stdout: "test result: FAILED. 0 passed; 1 failed; 0 ignored;",
      }).kind,
    ).toBe("test-failure");
    expect(recordedResult({ ...base, success: false }).kind).toBe(
      "runtime-error",
    );
  });
});

describe("errorTutorPrompt", () => {
  it("puts the rules first and never asks for the solution", () => {
    const { out } = outcome("compile-error-e0382");
    const prompt = errorTutorPrompt({ code: "fn main() {}\n", outcome: out });
    expect(prompt.indexOf("Don't write the solution")).toBeLessThan(
      prompt.indexOf("My code:"),
    );
    expect(prompt).toContain("Explain what the error means");
    expect(prompt).toContain("error[E0382]");
    expect(prompt).toContain("fn main() {}");
  });

  it("gives the task and the first failing check, not the tests", () => {
    const { out, f } = outcome("tests-fail");
    const names = testNames(f.testsFence ?? "");
    const prompt = errorTutorPrompt({
      code: f.learnerCode,
      check: "tests",
      testNames: names,
      outcome: out,
    });
    expect(prompt).toContain(
      `The task: make these checks pass: ${names[0].replace(/_+/g, " ")}`,
    );
    expect(prompt).toContain("my checks don't pass yet");
    expect(prompt).toContain("The first failing check:");
    expect(prompt).toMatch(/My result: .+\nExpected: .+/);
    expect(prompt).not.toContain("#[test]");
    expect(prompt).not.toContain("Explain what the error means");
  });

  it("gives the expected output and the first different line", () => {
    const { out } = outcome("hello-ok", {
      mode: "check",
      check: "stdout",
      expectedStdout: "Hello, Ferris!\n",
    });
    const prompt = errorTutorPrompt({
      code: "fn main() {}",
      check: "stdout",
      expectedStdout: "Hello, Ferris!\n",
      outcome: out,
    });
    expect(prompt).toContain(
      "The task: make the program print exactly this:\n```text\nHello, Ferris!\n```",
    );
    expect(prompt).toContain("my output doesn't match yet");
    expect(prompt).toContain(
      "My output: Hello, world!\nExpected: Hello, Ferris!",
    );
  });

  it("leaves out an error in the hidden checks, and works with no result", () => {
    const { out } = outcome("tests-renamed-fn");
    const prompt = errorTutorPrompt({
      code: "x",
      check: "tests",
      outcome: out,
    });
    expect(prompt).not.toContain("The compiler says");
    expect(prompt).toContain("My checks don't pass yet.");
    expect(errorTutorPrompt({ code: "x", check: "stdout" })).toContain(
      "My output doesn't match yet.",
    );
  });
});

describe("draftRev", () => {
  it("changes with the starter or the tests, not otherwise", () => {
    const a = draftRev("fn main() {}", "#[test] fn a() {}");
    expect(draftRev("fn main() {}", "#[test] fn a() {}")).toBe(a);
    expect(draftRev("fn main() { }", "#[test] fn a() {}")).not.toBe(a);
    expect(draftRev("fn main() {}", "#[test] fn b() {}")).not.toBe(a);
    expect(draftRev("fn main() {}")).toMatch(/^[0-9a-f]{8}$/);
  });

  it("starter and tests can't trade characters", () => {
    expect(draftRev("ab", "c")).not.toBe(draftRev("a", "bc"));
  });
});
