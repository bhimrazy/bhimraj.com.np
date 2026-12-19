/**
 * Client for play.rust-lang.org `/execute`. The HTTP status does not say
 * whether the learner's code is fine (compile errors and failed tests are
 * 200, an endless loop is 500), so results are classified by the body.
 */

/** Set to false to turn every Run into "Open in Rust Playground" site-wide. */
export const PLAYGROUND_RUN_ENABLED = true;

const EXECUTE_URL = "https://play.rust-lang.org/execute";
const CLIENT_TIMEOUT_MS = 20_000;
const COOLDOWN_MS = 1_000;

export type RunRequest = {
  code: string;
  /** Run `#[test]` fns (cargo test) instead of `main`. */
  tests: boolean;
};

type Ran = { stdout: string; stderr: string };

export type RunResult =
  | ({ kind: "success" } & Ran)
  | ({ kind: "compile-error" } & Ran)
  | ({ kind: "test-failure" } & Ran)
  /** Panic or non-zero exit from `main`. */
  | ({ kind: "runtime-error"; exitDetail: string } & Ran)
  /** The program ran past the Playground's ~10 s limit. */
  | { kind: "timeout" }
  /** The program printed more than the Playground keeps. */
  | { kind: "output-limit" }
  /** The caller aborted (re-run or unmount); show nothing. */
  | { kind: "cancelled" }
  | {
      kind: "unreachable";
      reason:
        "network" | "rate-limited" | "client-timeout" | "server" | "disabled";
      detail?: string;
    };

// Not plain `^error: `: a failed test run ends with "error: test failed".
// Both patterns also see the program's own output; a learner printing these
// exact lines is unlikely enough not to split stderr at cargo's Running line.
const COMPILE_FAILED =
  /^error\[E\d{4}\]: |^error: could not compile `|^error: aborting due to /m;
const TESTS_FAILED = /^test result: FAILED\./m;

/** Classifies a response from its status and parsed JSON body. */
export function classifyResponse(status: number, body: unknown): RunResult {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.success === "boolean") {
    const ran = {
      stdout: typeof b.stdout === "string" ? b.stdout : "",
      stderr: typeof b.stderr === "string" ? b.stderr : "",
    };
    if (b.success) return { kind: "success", ...ran };
    if (COMPILE_FAILED.test(ran.stderr))
      return { kind: "compile-error", ...ran };
    if (TESTS_FAILED.test(ran.stdout)) return { kind: "test-failure", ...ran };
    return {
      kind: "runtime-error",
      exitDetail: typeof b.exitDetail === "string" ? b.exitDetail : "",
      ...ran,
    };
  }
  const error = typeof b.error === "string" ? b.error : "";
  if (/timed out/i.test(error)) return { kind: "timeout" };
  if (/bytes of output/i.test(error)) return { kind: "output-limit" };
  if (status === 429) return { kind: "unreachable", reason: "rate-limited" };
  return {
    kind: "unreachable",
    reason: "server",
    detail: error || `HTTP ${status}`,
  };
}

/** One request to the Playground. Never throws. */
export async function runRust({
  code,
  tests,
  signal,
}: RunRequest & { signal?: AbortSignal }): Promise<RunResult> {
  if (!PLAYGROUND_RUN_ENABLED)
    return { kind: "unreachable", reason: "disabled" };
  if (signal?.aborted) return { kind: "cancelled" };
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CLIENT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const stopped = (): RunResult | null =>
    timedOut
      ? { kind: "unreachable", reason: "client-timeout" }
      : signal?.aborted
        ? { kind: "cancelled" }
        : null;

  try {
    const res = await fetch(EXECUTE_URL, {
      method: "POST",
      // Only content-type: any other header would need a CORS preflight.
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        channel: "stable",
        mode: "debug",
        edition: "2024",
        crateType: "bin",
        tests,
        code,
        backtrace: false,
      }),
      signal: controller.signal,
    });
    const body: unknown = await res.json().catch(() => null);
    // An abort while the body downloads lands in the catch above, not below.
    return stopped() ?? classifyResponse(res.status, body);
  } catch (error) {
    const reason = stopped();
    if (reason) return reason;
    return {
      kind: "unreachable",
      reason: "network",
      detail: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Why a run failed on the Playground's side, for the `playground_failed` event. */
export type PlaygroundFailure =
  "network" | "timeout" | "rate-limited" | "server";

/**
 * The Playground's part in a failed run, or null when the result came from
 * the learner's code. Not the program's own timeout (usually a loop that
 * never ends), not runs switched off on purpose, and not a network error
 * while the browser is offline.
 */
export function playgroundFailure(
  result: RunResult,
  offline: boolean,
): PlaygroundFailure | null {
  if (result.kind !== "unreachable") return null;
  switch (result.reason) {
    case "network":
      return offline ? null : "network";
    case "client-timeout":
      return "timeout";
    case "rate-limited":
    case "server":
      return result.reason;
    case "disabled":
      return null;
  }
}

/**
 * Results that depend only on the code, so they can be reused for unchanged
 * code. Not a timeout: under load the Playground can time out a program that
 * normally finishes.
 */
const isReusable = (r: RunResult) =>
  r.kind !== "cancelled" && r.kind !== "unreachable" && r.kind !== "timeout";

/**
 * One runner per editor: a new run aborts the one in flight, waits out a
 * short cooldown after the last response, and reuses the last result when
 * the code is unchanged.
 */
export function createRunner({
  cooldownMs = COOLDOWN_MS,
  run = runRust,
}: {
  cooldownMs?: number;
  run?: typeof runRust;
} = {}) {
  let last: { key: string; result: RunResult } | null = null;
  let current: AbortController | null = null;
  let readyAt = 0;

  return {
    async run(request: RunRequest): Promise<RunResult> {
      const key = `${request.tests ? "test" : "run"}\n${request.code}`;
      // Abort first, so a superseded run can't finish after a cached answer.
      current?.abort();
      current = null;
      if (last?.key === key) return last.result;

      const controller = new AbortController();
      current = controller;

      const wait = readyAt - Date.now();
      if (wait > 0) {
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (controller.signal.aborted) return { kind: "cancelled" };
      }

      const result = await run({ ...request, signal: controller.signal });
      if (current !== controller) return { kind: "cancelled" };
      current = null;
      if (result.kind !== "cancelled") readyAt = Date.now() + cooldownMs;
      if (isReusable(result)) last = { key, result };
      return result;
    },
    /** Abort the run in flight, e.g. on unmount. */
    cancel() {
      current?.abort();
      current = null;
    },
  };
}

/** "Open in Rust Playground" link carrying the code (for exercises, code + tests). */
export function playgroundUrl(code: string): string {
  const params = new URLSearchParams({
    version: "stable",
    mode: "debug",
    edition: "2024",
    code,
  });
  return `https://play.rust-lang.org/?${params}`;
}

/** Key for recorded outputs (`outputs.json`): sha256 hex of the code sent. */
export async function codeHash(code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** One entry of `outputs.json`, written by `scripts/check-rust.ts`. */
export type RecordedOutput = {
  stdout: string;
  /** Learner-visible part (`visibleStderr`). */
  stderr: string;
  success: boolean;
  rustVersion: string;
};
