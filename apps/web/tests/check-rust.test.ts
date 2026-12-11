import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RUST_VERSION } from "@/components/learn/rust-version";
import {
  type Backend,
  type Execution,
  judge,
  main,
  staleOutputs,
} from "../scripts/check-rust";

// Executions recorded from a `--remote --write` run of the checker on the
// fixture course (which also wrote its outputs.json), replayed offline here.
const root = fileURLToPath(
  new URL("./fixtures/learn/courses", import.meta.url),
);
const recorded: { code: string; tests: boolean; execution: Execution }[] =
  JSON.parse(
    readFileSync(
      new URL("./fixtures/learn/executions.json", import.meta.url),
      "utf8",
    ),
  );

const replay = (
  change: (code: string, e: Execution) => Execution = (_, e) => e,
): Backend => ({
  name: "replay",
  rustVersion: RUST_VERSION,
  parallel: 2,
  async run({ code, tests }) {
    const hit = recorded.find((r) => r.code === code && r.tests === tests);
    if (!hit) throw new Error(`no recorded execution for:\n${code}`);
    return change(code, hit.execution);
  },
});

const runCli = async (args: string[], backend: Backend) => {
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a) => {
    lines.push(a.join(" "));
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const code = await main(["--root", root, ...args], async () => backend);
  return { code, output: lines.join("\n") };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("check-rust", () => {
  it("passes the fixture course and its recorded outputs", async () => {
    const { code, output } = await runCli([], replay());
    expect(output).toContain("9 checks, 0 failed, 2 ignored blocks");
    expect(output).not.toContain("stale");
    expect(code).toBe(0);
  });

  it("fails when a solution stops passing, and flags outputs as stale", async () => {
    const { code, output } = await runCli(
      [],
      replay((code, e) =>
        code.includes('println!("Hello, world!")')
          ? { success: false, stdout: "", stderr: "", timedOut: true }
          : e,
      ),
    );
    expect(output).toMatch(
      /FAIL {2}line 44 +Playground "demo-hello": expected to run, but it ran too long/,
    );
    expect(output).toMatch(/outputs\.json is stale \(success changed for /);
    expect(code).toBe(1);
  });

  it("prints the pinned version for CI", async () => {
    const { code, output } = await runCli(["--print-rust-version"], replay());
    expect(output).toBe(RUST_VERSION);
    expect(code).toBe(0);
  });
});

describe("judge", () => {
  const compileError = (code: string): Execution => ({
    success: false,
    stdout: "",
    stderr: `error[${code}]: something\n --> src/main.rs:1:1\n\nerror: aborting due to 1 previous error\n`,
  });

  it("counts both a compile error and failing checks as a starter not passing", () => {
    expect(judge({ type: "not-passing" }, compileError("E0425")).ok).toBe(true);
    expect(
      judge(
        { type: "not-passing" },
        {
          success: false,
          stdout: "test result: FAILED. 0 passed; 1 failed;",
          stderr: "",
        },
      ),
    ).toEqual({ ok: true, detail: "does not pass yet (tests failed)" });
    expect(
      judge(
        { type: "not-passing", expected: "6" },
        { success: true, stdout: "6\n", stderr: "" },
      ).ok,
    ).toBe(false);
  });

  it("needs the stated error code for compile_fail", () => {
    expect(
      judge({ type: "compile_fail", code: "E0382" }, compileError("E0382")).ok,
    ).toBe(true);
    expect(
      judge({ type: "compile_fail", code: "E0382" }, compileError("E0308")),
    ).toEqual({
      ok: false,
      detail:
        "expected E0382, but it failed to compile: error[E0308]: something (line 1)",
    });
  });
});

describe("staleOutputs", () => {
  const out = (success: boolean) => ({
    stdout: "",
    stderr: "",
    success,
    rustVersion: "1.0.0",
  });

  it("ignores stdout and version, and catches missing, extra and changed entries", () => {
    expect(
      staleOutputs(
        { a: { ...out(true), stdout: "old" } },
        { a: { ...out(true), rustVersion: "2.0.0" } },
      ),
    ).toEqual([]);
    expect(
      staleOutputs(
        { a: out(true), b: out(true) },
        { a: out(false), c: out(true) },
      ),
    ).toEqual([
      "success changed for a",
      "missing output for c",
      "unused output b",
    ]);
  });
});
