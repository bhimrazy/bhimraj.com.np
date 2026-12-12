import { describe, expect, it } from "vitest";
import {
  type CommandRun,
  disallowed,
  judgeTerminal,
  lessonPlace,
  matchOutput,
  normalizeOutput,
} from "../scripts/check-projects";

describe("normalizeOutput", () => {
  it("drops colours, CRLF, edge spaces and blank lines", () => {
    expect(
      normalizeOutput(
        "\u001b[1m\u001b[32m   Compiling\u001b[0m bpe\r\n\r\n  test a ... ok  \n",
      ),
    ).toEqual(["Compiling bpe", "test a ... ok"]);
  });
});

describe("matchOutput", () => {
  const cargoTest = `   Compiling bpe v0.1.0 (/tmp/x/bpe)
    Finished \`test\` profile [unoptimized + debuginfo] target(s) in 0.21s
     Running unittests src/lib.rs (/tmp/target/debug/deps/bpe-1234)

running 2 tests
test vocab::tests::decodes_text ... ok
test vocab::tests::reports_an_unknown_id ... ok

test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
`;

  it("finds expected lines in order, skipping lines in between", () => {
    expect(
      matchOutput(
        "test vocab::tests::decodes_text ... ok\n\ntest result: ok. 2 passed; [..]",
        cargoTest,
      ),
    ).toEqual({ ok: true, lines: 2 });
  });

  it("matches [..] within one line only, and the whole line", () => {
    expect(matchOutput("Compiling bpe v0.1.0 ([..])", cargoTest).ok).toBe(true);
    expect(matchOutput("[..]finished in [..]s", cargoTest).ok).toBe(true);
    // A part of a line is not enough.
    expect(matchOutput("2 passed", cargoTest)).toEqual({
      ok: false,
      missing: "2 passed",
    });
    // Regex characters are literal.
    expect(matchOutput("test result: ok. 2 passed.*", cargoTest).ok).toBe(
      false,
    );
  });

  it("fails on the first line out of order", () => {
    expect(
      matchOutput(
        "test result: ok. 2 passed; [..]\ntest vocab::tests::decodes_text ... ok",
        cargoTest,
      ),
    ).toEqual({ ok: false, missing: "test vocab::tests::decodes_text ... ok" });
  });
});

describe("disallowed", () => {
  it("lets cargo, rustc, maturin, python and cd through, nothing else", () => {
    expect(disallowed(["cargo", "test"])).toBeNull();
    expect(disallowed(["cargo", "run", "--release"])).toBeNull();
    expect(disallowed(["rustc", "--version"])).toBeNull();
    expect(disallowed(["maturin", "develop", "--release"])).toBeNull();
    expect(disallowed(["python", "-m", "venv", ".venv"])).toBeNull();
    expect(disallowed(["cd", "bpe"])).toBeNull();

    expect(disallowed(["cargo", "install", "ripgrep"])).toBe(
      "cargo may run only new, init, add, build, check, run, test, --version",
    );
    expect(disallowed(["python", "script.py"])).toContain("may run only");
    expect(disallowed(["curl", "https://example.com"])).toContain(
      "curl is not one of",
    );
    expect(disallowed(["cd"])).toBe("cd takes one folder");
  });
});

describe("judgeTerminal", () => {
  const run = (code: number, output = "", command = "cargo test") =>
    ({ command, code, output, timedOut: false }) satisfies CommandRun;

  it("wants every command to succeed and the output to match", () => {
    expect(
      judgeTerminal({ output: "Hello, world!" }, [
        run(0, "Created", "cargo new bpe"),
        run(0, "Hello, world!", "cargo run"),
      ]),
    ).toEqual({ ok: true, detail: "output matches 1 line(s)" });
    expect(
      judgeTerminal({}, [run(101, "error: no", "cargo new bpe"), run(0)]),
    ).toMatchObject({
      ok: false,
      detail: expect.stringContaining("cargo new bpe"),
    });
    expect(judgeTerminal({ output: "bye" }, [run(0, "hi")])).toMatchObject({
      ok: false,
      detail: expect.stringContaining('no line matching "bye"'),
    });
  });

  it("checks a failure the lesson shows on purpose", () => {
    const e0603 =
      "error[E0603]: module `training` is private\n --> src/main.rs:17:27\n";
    expect(judgeTerminal({ expect: "E0603" }, [run(101, e0603)])).toEqual({
      ok: true,
      detail: "fails with E0603",
    });
    expect(judgeTerminal({ expect: "E0277" }, [run(101, e0603)])).toMatchObject(
      { ok: false, detail: expect.stringContaining("got E0603") },
    );
    expect(judgeTerminal({ exit: 101 }, [run(0)])).toMatchObject({
      ok: false,
    });
    expect(judgeTerminal({ exit: 101 }, [run(1)])).toMatchObject({
      ok: false,
      detail: expect.stringContaining("exit with 101, got 1"),
    });
    expect(judgeTerminal({ expect: "E0603" }, [run(0)])).toMatchObject({
      ok: false,
      detail: expect.stringContaining("to fail"),
    });
  });

  it("fails a command that ran too long", () => {
    expect(judgeTerminal({}, [{ ...run(1), timedOut: true }])).toEqual({
      ok: false,
      detail: "`cargo test` ran too long",
    });
  });
});

describe("lessonPlace", () => {
  it("reads stage, order and optional from frontmatter", () => {
    expect(
      lessonPlace(
        "---\ntitle: X\nstage: 5\norder: 2\noptional: true\n---\nbody",
      ),
    ).toEqual({ stage: 5, order: 2, optional: true });
    expect(lessonPlace("---\nstage: 5\norder: 1\n---\n")).toEqual({
      stage: 5,
      order: 1,
      optional: false,
    });
    expect(lessonPlace("no frontmatter")).toBeNull();
  });
});
