import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseLessonCode } from "@/components/learn/lesson-code";
import { RUST_VERSION } from "@/components/learn/rust-version";
import {
  type Backend,
  type Execution,
  judge,
  lessonJobs,
  main,
  stableText,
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

describe("lessonJobs", () => {
  it("checks fresh blocks but doesn't record them", () => {
    const hints = ["a", "b", "c"]
      .map((t) => `<Hint title="${t}">x</Hint>`)
      .join("\n\n");
    const source = [
      "<Playground fresh>\n\n```rust\nfn main() {}\n```\n\n</Playground>",
      '<Predict id="p" fresh expect="E0384">\n\n```rust\nfn main() {}\n```\n\n</Predict>',
      "<Playground>\n\n```rust\nfn main() { }\n```\n\n</Playground>",
      `<Exercise id="e" check="stdout" fresh>\n\n\`\`\`rust starter\nfn main() {}\n\`\`\`\n\n\`\`\`text expected\nx\n\`\`\`\n\n\`\`\`rust solution\nfn main() {}\n\`\`\`\n\n${hints}\n\n</Exercise>`,
    ].join("\n\n");
    const { prose, items } = parseLessonCode(source);
    const { jobs } = lessonJobs("x.mdx", prose, items);
    expect(jobs.map((j) => [j.label, j.expect.type, j.record])).toEqual([
      ["Playground", "runs", false],
      ['Predict "p"', "compile_fail", false],
      ["Playground", "runs", true],
      ['Exercise "e" solution', "stdout", false],
      ['Exercise "e" starter', "starter", false],
    ]);
  });
});

describe("judge", () => {
  const fixture = (name: string): Execution => {
    const f = JSON.parse(
      readFileSync(
        new URL(`./fixtures/playground/${name}.json`, import.meta.url),
        "utf8",
      ),
    );
    return {
      success: f.body.success,
      stdout: f.body.stdout,
      stderr: f.body.stderr,
    };
  };
  const errors = (...codes: string[]): Execution => ({
    success: false,
    stdout: "",
    stderr: codes
      .map((c) => `error[${c}]: something\n --> src/main.rs:1:1\n`)
      .join("\n"),
  });

  it("needs the stated code as the first error", () => {
    const expect382 = { type: "compile_fail", code: "E0382" } as const;
    expect(judge(expect382, errors("E0382")).ok).toBe(true);
    expect(judge(expect382, errors("E0425", "E0382"))).toEqual({
      ok: false,
      detail:
        "expected E0382 as the first error, but it failed to compile: error[E0425]: something (line 1)",
    });
    expect(judge(expect382, fixture("hello-ok")).detail).toBe(
      "expected E0382, but it compiled and ran",
    );
  });

  it("wants a starter to compile and then fail the check", () => {
    const tests = { type: "starter", check: "tests" } as const;
    expect(judge(tests, fixture("tests-fail"))).toEqual({
      ok: true,
      detail: "does not pass yet (2 test(s) fail)",
    });
    expect(judge(tests, fixture("tests-pass")).ok).toBe(false);
    expect(judge(tests, fixture("tests-renamed-fn")).detail).toMatch(
      /^starter does not compile: error\[E0425\].*compile_fail=EXXXX/,
    );
    expect(
      judge({ ...tests, compileFail: "E0425" }, fixture("tests-renamed-fn")),
    ).toEqual({ ok: true, detail: "does not compile yet (E0425)" });

    const stdout = { type: "starter", check: "stdout", expected: "x" } as const;
    expect(judge(stdout, fixture("hello-ok")).ok).toBe(true);
    expect(
      judge({ ...stdout, expected: "Hello, world!" }, fixture("hello-ok")).ok,
    ).toBe(false);
    expect(judge(stdout, fixture("panic-main")).detail).toBe(
      "starter panicked: index out of bounds: the len is 0 but the index is 0",
    );
    expect(
      judge(stdout, { success: false, stdout: "", stderr: "", timedOut: true })
        .detail,
    ).toBe("starter ran too long");
  });

  it("wants a panic, not a compile error or a clean run, for expect=panic", () => {
    const panics = { type: "panics" } as const;
    expect(judge(panics, fixture("panic-main"))).toEqual({
      ok: true,
      detail: "panics",
    });
    expect(judge(panics, fixture("hello-ok")).detail).toBe(
      "expected a panic, but it ran to the end",
    );
    // A panic that was caught leaves a clean exit: not what the lesson shows.
    const caught = { ...fixture("panic-main"), success: true };
    expect(judge(panics, caught).ok).toBe(false);
    expect(
      judge(panics, { success: false, stdout: "", stderr: "", timedOut: true })
        .detail,
    ).toBe("expected a panic, but it ran too long");
    expect(judge(panics, errors("E0382")).ok).toBe(false);
  });

  it("wants a solution to run every listed test, none ignored", () => {
    const all = fixture("tests-pass");
    expect(
      judge(
        {
          type: "passes",
          tests: ["counts_three_words", "empty_text_has_no_words"],
        },
        all,
      ),
    ).toEqual({ ok: true, detail: "passes 2 test(s)" });
    expect(judge({ type: "passes", tests: ["a", "b", "c"] }, all).detail).toBe(
      "2 test(s) passed, but the checklist lists 3",
    );
    expect(
      judge(
        { type: "passes", tests: ["a", "b"] },
        fixture("tests-should-panic-ignored"),
      ).detail,
    ).toBe("1 test(s) ignored");
  });
});

describe("staleOutputs", () => {
  const out = (success: boolean, rustVersion = "1.0.0") => ({
    stdout: "",
    stderr: "",
    success,
    rustVersion,
  });

  it("catches missing, extra and changed entries, but not stdout", () => {
    expect(
      staleOutputs({ a: { ...out(true), stdout: "old" } }, { a: out(true) }),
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

  it("catches another Rust version unless told not to", () => {
    const fresh = { a: out(true, "2.0.0") };
    expect(staleOutputs({ a: out(true) }, fresh)).toEqual([
      "a was recorded on Rust 1.0.0",
    ]);
    expect(staleOutputs({ a: out(true) }, fresh, true)).toEqual([]);
  });
});

describe("stableText", () => {
  it("drops thread ids and test timings", () => {
    expect(
      stableText(
        "thread 'main' (13) panicked at src/main.rs:4:25:\ntest result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s",
      ),
    ).toBe(
      "thread 'main' panicked at src/main.rs:4:25:\ntest result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out",
    );
  });
});

describe("CLI arguments", () => {
  it("rejects a missing --root value, unknown arguments and a missing root", async () => {
    await expect(main(["--root"])).rejects.toThrow("--root needs a directory.");
    await expect(main(["lesson.mdx"])).rejects.toThrow(
      "Unknown argument: lesson.mdx",
    );
    await expect(main(["--root", "/nonexistent-course-root"])).rejects.toThrow(
      "does not exist",
    );
  });

  it("keeps the local-project flags with --local", async () => {
    await expect(main(["--only", "save-and-load"])).rejects.toThrow(
      "--only and --print-output go with --local.",
    );
    await expect(main(["--local", "--only"])).rejects.toThrow(
      "--only needs a lesson slug.",
    );
    await expect(main(["--local", "--remote"])).rejects.toThrow(
      "drop --remote",
    );
  });
});
