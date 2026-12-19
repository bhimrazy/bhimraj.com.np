import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  errorDocUrl,
  glossFor,
  glossForMessage,
} from "@/components/learn/runner/glosses";
import {
  assembleTestProgram,
  learnerLineCount,
  testNames,
} from "@/components/learn/runner/harness";
import {
  compareStdout,
  humanTestName,
  parseStderr,
  parseTestOutput,
  visibleStderr,
} from "@/components/learn/runner/output";
import {
  classifyResponse,
  codeHash,
  createRunner,
  PLAYGROUND_RUN_ENABLED,
  playgroundFailure,
  playgroundUrl,
  type RunResult,
  runRust,
} from "@/components/learn/runner/playground";

// Real /execute responses, captured 2026-12-11 (rustc 1.100.1 stable).
type Fixture = {
  learnerCode: string;
  testsFence: string | null;
  request: { code: string; tests: boolean };
  status: number;
  body: Record<string, unknown>;
};
const dir = new URL("./fixtures/playground/", import.meta.url);
const fixture = (name: string): Fixture =>
  JSON.parse(readFileSync(new URL(`${name}.json`, dir), "utf8"));
const classify = (name: string) => {
  const f = fixture(name);
  return classifyResponse(f.status, f.body);
};
const ran = (name: string) => {
  const r = classify(name);
  if (!("stderr" in r)) throw new Error(`${name} did not run`);
  return r;
};

describe("harness", () => {
  it("appends the checks after the learner's code, keeping its lines", () => {
    const f = fixture("tests-pass");
    const program = assembleTestProgram(f.learnerCode, f.testsFence ?? "");
    // The fixture was sent with this exact program.
    expect(program).toBe(f.request.code);
    expect(program.split("\n").slice(0, 7).join("\n")).toBe(f.learnerCode);
    expect(program).toContain(
      "#[cfg(test)]\n#[allow(unused_imports)]\nmod __checks {\nuse super::*;",
    );
    expect(learnerLineCount(f.learnerCode)).toBe(7);
  });

  it("normalises CRLF and trailing blank lines", () => {
    expect(learnerLineCount("fn main() {}\r\n\r\n")).toBe(1);
    expect(learnerLineCount("")).toBe(0);
    expect(assembleTestProgram("a\r\nb\n\n", "#[test]\nfn t() {}")).toMatch(
      /^a\nb\n\n#\[cfg\(test\)\]/,
    );
  });

  it("lists test names in order, attributes allowed", () => {
    expect(
      testNames(
        "#[test]\nfn first() {}\n\n#[test]\n#[should_panic]\nfn second_one() {}\nfn helper() {}",
      ),
    ).toEqual(["first", "second_one"]);
  });

  it("skips commented-out tests and reads attributes before #[test]", () => {
    expect(
      testNames(
        "// #[test] fn commented() {}\n/* #[test]\nfn blocked() {} */\n#[should_panic]\n#[test]\nfn panics() {}",
      ),
    ).toEqual(["panics"]);
  });
});

describe("classifyResponse", () => {
  it.each<[string, RunResult["kind"]]>([
    ["hello-ok", "success"],
    ["warning-unused", "success"],
    ["tests-pass", "success"],
    ["compile-error-e0382", "compile-error"],
    ["compile-error-e0384", "compile-error"],
    ["compile-error-e0596", "compile-error"],
    ["multiple-errors", "compile-error"],
    ["non-ascii-span", "compile-error"],
    ["tests-renamed-fn", "compile-error"],
    ["tests-fail", "test-failure"],
    ["panic-main", "runtime-error"],
    ["timeout-loop", "timeout"],
    ["output-flood", "output-limit"],
    ["tests-unclosed-brace", "compile-error"],
    ["tests-should-panic-ignored", "success"],
    ["panic-in-std", "runtime-error"],
  ])("%s → %s", (name, kind) => {
    expect(classify(name).kind).toBe(kind);
  });

  it("covers every captured fixture", () => {
    const names = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(names).toHaveLength(16);
  });

  it("treats other errors as unreachable", () => {
    expect(classifyResponse(429, null)).toEqual({
      kind: "unreachable",
      reason: "rate-limited",
    });
    expect(classifyResponse(400, { error: "missing field `mode`" })).toEqual({
      kind: "unreachable",
      reason: "server",
      detail: "missing field `mode`",
    });
    expect(classifyResponse(502, "<html>")).toMatchObject({
      kind: "unreachable",
      reason: "server",
    });
  });
});

describe("playgroundFailure", () => {
  const unreachable = (
    reason: Extract<RunResult, { kind: "unreachable" }>["reason"],
  ): RunResult => ({ kind: "unreachable", reason });

  it("names the Playground's failures", () => {
    expect(playgroundFailure(unreachable("network"), false)).toBe("network");
    expect(playgroundFailure(unreachable("client-timeout"), false)).toBe(
      "timeout",
    );
    expect(playgroundFailure(unreachable("rate-limited"), false)).toBe(
      "rate-limited",
    );
    expect(playgroundFailure(unreachable("server"), false)).toBe("server");
  });

  it("leaves out the learner's own results", () => {
    // A program that runs too long is usually a loop that never ends.
    expect(playgroundFailure({ kind: "timeout" }, false)).toBeNull();
    expect(
      playgroundFailure(
        { kind: "compile-error", stdout: "", stderr: "" },
        false,
      ),
    ).toBeNull();
    expect(playgroundFailure({ kind: "output-limit" }, false)).toBeNull();
    expect(playgroundFailure({ kind: "cancelled" }, false)).toBeNull();
  });

  it("leaves out an offline browser and runs switched off", () => {
    expect(playgroundFailure(unreachable("network"), true)).toBeNull();
    expect(playgroundFailure(unreachable("disabled"), false)).toBeNull();
  });
});

describe("parseStderr", () => {
  it("separates build noise from a diagnostic", () => {
    const out = parseStderr(ran("compile-error-e0382").stderr);
    expect(out.buildLog).toContain("Compiling playground");
    expect(out.buildLog).toContain("could not compile");
    expect(out.buildLog).toContain("rustc --explain E0382");
    expect(out.programStderr).toBe("");
    expect(out.panic).toBeNull();
    expect(out.diagnostics).toHaveLength(1);
    const [d] = out.diagnostics;
    expect(d).toMatchObject({
      level: "error",
      code: "E0382",
      message: "borrow of moved value: `name`",
      line: 4,
      column: 16,
      inLearnerCode: true,
      help: [
        "consider cloning the value if the performance cost is acceptable",
      ],
    });
    expect(d.snippet.split("\n")[0]).toBe(" --> src/main.rs:4:16");
    expect(d.snippet).toContain("let other = name.clone();");
    expect(d.snippet).toContain("^^^^ value borrowed here after move");
  });

  it.each([
    [
      "compile-error-e0384",
      "E0384",
      3,
      5,
      "consider making this binding mutable",
    ],
    [
      "compile-error-e0596",
      "E0596",
      3,
      5,
      "consider changing this to be mutable",
    ],
  ])("%s", (name, code, line, column, help) => {
    const [d] = parseStderr(ran(name).stderr).diagnostics;
    expect(d).toMatchObject({ code, line, column, help: [help] });
  });

  it("keeps every error, with notes left in the snippet", () => {
    const { diagnostics } = parseStderr(ran("multiple-errors").stderr);
    expect(diagnostics.map((d) => [d.code, d.line, d.column])).toEqual([
      ["E0308", 2, 22],
      ["E0308", 3, 28],
    ]);
    expect(diagnostics[1].snippet).toContain("= note: expected struct");
    expect(diagnostics[1].help).toEqual([
      "consider using `.collect()` to convert the `Iterator` into a `Vec<&str>`",
    ]);
  });

  it("parses a warning on a successful run", () => {
    const out = parseStderr(ran("warning-unused").stderr);
    expect(out.diagnostics).toMatchObject([
      {
        level: "warning",
        code: null,
        message: "unused variable: `unused`",
        line: 2,
        column: 9,
      },
    ]);
    expect(out.buildLog).toContain("generated 1 warning");
    expect(out.programStderr).toBe("");
  });

  it("counts columns in characters on a non-ASCII line", () => {
    const f = fixture("non-ascii-span");
    const [d] = parseStderr(ran("non-ascii-span").stderr).diagnostics;
    expect(d).toMatchObject({ code: "E0308", line: 2, column: 50 });
    const line = f.learnerCode.split("\n")[1];
    expect(Array.from(line).slice(49, 57).join("")).toBe("greeting");
  });

  it("marks spans inside the hidden checks", () => {
    const f = fixture("tests-renamed-fn");
    const out = parseStderr(
      ran("tests-renamed-fn").stderr,
      learnerLineCount(f.learnerCode),
    );
    expect(out.diagnostics).toMatchObject([
      { code: "E0425", line: 16, inLearnerCode: false },
    ]);
    expect(out.diagnostics[0].message).toBe(
      "cannot find function `count_words` in this scope",
    );
  });

  it("finds a panic in main, with the thread id dropped", () => {
    const r = ran("panic-main");
    expect(r.stdout).toBe("before\n");
    const out = parseStderr(r.stderr, 5);
    expect(out.diagnostics).toEqual([]);
    expect(out.programStderr).toMatch(/^thread 'main' \(\d+\) panicked/);
    expect(out.panic).toEqual({
      thread: "main",
      message: "index out of bounds: the len is 0 but the index is 0",
      line: 4,
      column: 25,
      inLearnerCode: true,
    });
  });

  it("points an unclosed brace at the learner's code, not the checks", () => {
    const f = fixture("tests-unclosed-brace");
    const [d] = parseStderr(
      ran("tests-unclosed-brace").stderr,
      learnerLineCount(f.learnerCode),
    ).diagnostics;
    // rustc's primary span is line 17, the end of the assembled file.
    expect(d.snippet).toContain("--> src/main.rs:17:3");
    expect(d).toMatchObject({
      message: "this file contains an unclosed delimiter",
      line: 3,
      column: 42,
      inLearnerCode: true,
    });
    expect(f.learnerCode.split("\n")[2][41]).toBe("{");
    expect(d.hint).toMatch(/never closed/);
  });

  it("does not map a panic inside the standard library to an editor line", () => {
    expect(parseStderr(ran("panic-in-std").stderr).panic).toEqual({
      thread: "main",
      message: "capacity overflow",
      line: null,
      column: null,
      inLearnerCode: false,
    });
  });

  it("reads output without cargo lines (recorded or local rustc)", () => {
    const out = parseStderr(
      "error[E0384]: cannot assign twice to immutable variable `x`\n --> src/main.rs:3:5\n  |\n\nerror: aborting due to 1 previous error\n\nFor more information about this error, try `rustc --explain E0384`.\n",
    );
    expect(out.diagnostics).toHaveLength(1);
    expect(out.programStderr).toBe("");
    expect(
      parseStderr("thread 'main' panicked at src/main.rs:2:5:\nboom\n").panic,
    ).toMatchObject({ thread: "main", message: "boom", line: 2 });
  });
});

describe("visibleStderr", () => {
  it("drops cargo noise and keeps diagnostics and program stderr", () => {
    expect(visibleStderr(ran("hello-ok").stderr)).toBe("");
    const panic = visibleStderr(ran("panic-main").stderr);
    expect(panic).toMatch(/^thread 'main'/);
    expect(panic).not.toContain("Compiling");
    const error = visibleStderr(ran("compile-error-e0384").stderr);
    expect(error).toMatch(/^error\[E0384\]/);
    expect(error).not.toContain("could not compile");
    expect(error).not.toContain("rustc --explain");
  });
});

describe("parseTestOutput", () => {
  it("reads passing tests", () => {
    const report = parseTestOutput(ran("tests-pass").stdout);
    expect(report.consistent).toBe(true);
    expect(report.summary).toEqual({ passed: 2, failed: 0, ignored: 0 });
    expect(report.tests.map((t) => [t.title, t.status])).toEqual([
      ["empty text has no words", "ok"],
      ["counts three words", "ok"],
    ]);
  });

  it("reads failures without the panic location", () => {
    const report = parseTestOutput(ran("tests-fail").stdout);
    expect(report.consistent).toBe(true);
    expect(report.summary).toEqual({ passed: 1, failed: 2, ignored: 0 });
    const byName = Object.fromEntries(
      report.tests.map((t) => [t.title, t] as const),
    );
    expect(byName["counts three words"].status).toBe("ok");
    expect(byName["empty text has no words"]).toMatchObject({
      status: "failed",
      message: "assertion `left == right` failed\n  left: 1\n right: 0",
    });
    expect(byName["empty text has no words"].printed).toBeUndefined();
    expect(byName["ignores double spaces"]).toMatchObject({
      status: "failed",
      message:
        "assertion `left == right` failed: two spaces are one gap\n  left: 3\n right: 2",
      printed: "checking a string with two spaces",
    });
  });

  it("reads should-panic and ignored tests", () => {
    const report = parseTestOutput(ran("tests-should-panic-ignored").stdout);
    expect(report.consistent).toBe(true);
    expect(report.summary).toEqual({ passed: 2, failed: 0, ignored: 1 });
    expect(report.tests.map((t) => [t.title, t.status])).toEqual([
      ["not ready yet", "ignored"],
      ["finds the first word", "ok"],
      ["panics on empty text", "ok"],
    ]);
  });

  it("flags output whose counts disagree", () => {
    const stdout = ran("tests-pass").stdout.replace("2 passed", "3 passed");
    expect(parseTestOutput(stdout).consistent).toBe(false);
    expect(parseTestOutput("").consistent).toBe(false);
  });

  it("names tests for people", () => {
    expect(humanTestName("__checks::counts_two_words")).toBe(
      "counts two words",
    );
  });
});

describe("compareStdout", () => {
  it("ignores CRLF, trailing spaces and surrounding blank lines", () => {
    expect(
      compareStdout(ran("hello-ok").stdout, "\nHello, world!  \r\n").ok,
    ).toBe(true);
  });

  it("reports the first differing line", () => {
    expect(compareStdout("a\nb\nc\n", "a\nB\nc")).toMatchObject({
      ok: false,
      firstDifference: 2,
    });
    expect(compareStdout("a\n", "a\nb").firstDifference).toBe(2);
  });
});

describe("glosses", () => {
  const codes = [
    "E0384",
    "E0308",
    "E0382",
    "E0499",
    "E0502",
    "E0596",
    "E0425",
    "E0433",
    "E0599",
    "E0277",
    "E0106",
    "E0716",
    "E0594",
    "E0368",
    "E0282",
    "E0765",
    "E0004",
    "E0507",
    "E0606",
    "E0046",
    "E0515",
    "E0597",
    "E0603",
    "E0373",
    "E0117",
  ];

  it.each(codes)("%s has one sentence", (code) => {
    const gloss = glossFor(code) ?? "";
    expect(gloss).toMatch(/^[A-Z].*\.$/);
    expect(gloss.length).toBeLessThan(160);
  });

  it("builds error index links for valid codes only", () => {
    expect(errorDocUrl("E0382")).toBe(
      "https://doc.rust-lang.org/error_codes/E0382.html",
    );
    expect(errorDocUrl("../x")).toBeUndefined();
    expect(glossFor("E9999")).toBeUndefined();
  });

  it("glosses errors without a code by their message", () => {
    expect(
      glossForMessage("invalid format string: expected `}`, found `.`"),
    ).toMatch(/^[A-Z].*\.$/);
    expect(glossForMessage("mismatched types")).toBeUndefined();
  });

  it("glosses a quote inside a string, in a let and in println!", () => {
    // Messages from the Playground (stable, 2024 edition).
    for (const message of [
      'expected one of `.`, `;`, `?`, `else`, or an operator, found `" to me"`',
      'expected `,`, found `" to me"`',
    ]) {
      expect(glossForMessage(message)).toMatch(/string ended earlier/);
    }
    expect(glossForMessage("expected `;`, found `}`")).toBeUndefined();
  });
});

describe("runRust", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is switched on (the kill switch turns Run into a Playground link)", () => {
    expect(PLAYGROUND_RUN_ENABLED).toBe(true);
  });

  it("posts the Playground's request shape with only a content-type header", async () => {
    const f = fixture("tests-fail");
    const fetchMock = vi.fn(async () => Response.json(f.body, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await runRust({ code: f.request.code, tests: true });
    expect(result.kind).toBe("test-failure");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://play.rust-lang.org/execute");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(JSON.parse(init.body as string)).toEqual(f.request);
  });

  it("returns the timeout result for a 500 with a deadline error", async () => {
    const f = fixture("timeout-loop");
    vi.stubGlobal("fetch", async () => Response.json(f.body, { status: 500 }));
    expect(await runRust({ code: "", tests: false })).toEqual({
      kind: "timeout",
    });
  });

  it("separates network failures from the caller's abort", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await runRust({ code: "", tests: false })).toEqual({
      kind: "unreachable",
      reason: "network",
      detail: "Failed to fetch",
    });

    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    const pending = runRust({
      code: "",
      tests: false,
      signal: controller.signal,
    });
    controller.abort();
    expect(await pending).toEqual({ kind: "cancelled" });
  });

  it("reports an abort while the body downloads as cancelled", async () => {
    const controller = new AbortController();
    vi.stubGlobal("fetch", async () => ({
      status: 200,
      json: async () => {
        controller.abort();
        throw new DOMException("aborted", "AbortError");
      },
    }));
    expect(
      await runRust({ code: "", tests: false, signal: controller.signal }),
    ).toEqual({ kind: "cancelled" });
  });

  it("returns at once, with no timer left, when already aborted", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    controller.abort();
    expect(
      await runRust({ code: "", tests: false, signal: controller.signal }),
    ).toEqual({ kind: "cancelled" });
    expect(vi.getTimerCount()).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives up after 20 s and calls it unreachable", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    const pending = runRust({ code: "", tests: false });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await pending).toEqual({
      kind: "unreachable",
      reason: "client-timeout",
    });
  });
});

describe("createRunner", () => {
  it("reuses the result for unchanged code and reruns changed code", async () => {
    const run = vi.fn(async (): Promise<RunResult> => ({
      kind: "success",
      stdout: "hi\n",
      stderr: "",
    }));
    const runner = createRunner({ cooldownMs: 0, run });
    const a = await runner.run({ code: "fn main() {}", tests: false });
    const b = await runner.run({ code: "fn main() {}", tests: false });
    expect(b).toBe(a);
    expect(run).toHaveBeenCalledTimes(1);
    await runner.run({ code: "fn main() {}", tests: true });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it.each<RunResult>([
    { kind: "unreachable", reason: "network" },
    { kind: "timeout" },
  ])("does not cache $kind results", async (result) => {
    const run = vi.fn(async () => result);
    const runner = createRunner({ cooldownMs: 0, run });
    await runner.run({ code: "x", tests: false });
    await runner.run({ code: "x", tests: false });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("aborts a run in flight before answering from the cache", async () => {
    const pending: ((r: RunResult) => void)[] = [];
    const run = vi.fn(
      ({ signal }: { signal?: AbortSignal }) =>
        new Promise<RunResult>((resolve) => {
          pending.push(resolve);
          signal?.addEventListener("abort", () =>
            resolve({ kind: "cancelled" }),
          );
        }),
    );
    const runner = createRunner({ cooldownMs: 0, run });
    const x = runner.run({ code: "x", tests: false });
    pending[0]({ kind: "success", stdout: "x", stderr: "" });
    const first = await x;
    const y = runner.run({ code: "y", tests: false });
    const again = await runner.run({ code: "x", tests: false });
    expect(again).toBe(first);
    expect((await y).kind).toBe("cancelled");
    // A late answer for y must not replace the cached x.
    pending[1]({ kind: "success", stdout: "y", stderr: "" });
    expect(await runner.run({ code: "x", tests: false })).toBe(first);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("aborts the run in flight when a new one starts", async () => {
    const signals: AbortSignal[] = [];
    const run = vi.fn(
      ({ signal }: { signal?: AbortSignal }) =>
        new Promise<RunResult>((resolve) => {
          if (signal) signals.push(signal);
          signal?.addEventListener("abort", () =>
            resolve({ kind: "cancelled" }),
          );
          setTimeout(
            () => resolve({ kind: "success", stdout: "", stderr: "" }),
            10,
          );
        }),
    );
    const runner = createRunner({ cooldownMs: 0, run });
    const first = runner.run({ code: "a", tests: false });
    const second = runner.run({ code: "b", tests: false });
    expect((await first).kind).toBe("cancelled");
    expect((await second).kind).toBe("success");
    expect(signals[0].aborted).toBe(true);
  });

  it("waits out the cooldown after a response", async () => {
    vi.useFakeTimers();
    const run = vi.fn(async (): Promise<RunResult> => ({
      kind: "success",
      stdout: "",
      stderr: "",
    }));
    const runner = createRunner({ cooldownMs: 1000, run });
    await runner.run({ code: "a", tests: false });
    const next = runner.run({ code: "b", tests: false });
    await vi.advanceTimersByTimeAsync(999);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await next;
    expect(run).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("links and hashes", () => {
  it("encodes code into a Playground link", () => {
    const url = new URL(playgroundUrl('fn main() { println!("a & b"); }'));
    expect(url.origin).toBe("https://play.rust-lang.org");
    expect(url.searchParams.get("edition")).toBe("2024");
    expect(url.searchParams.get("mode")).toBe("debug");
    expect(url.searchParams.get("code")).toBe(
      'fn main() { println!("a & b"); }',
    );
  });

  it("hashes code with sha256", async () => {
    expect(await codeHash("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });
});
