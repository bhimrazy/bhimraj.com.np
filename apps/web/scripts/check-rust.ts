/**
 * Checks the Rust in course lessons and records the outputs the lesson page
 * shows before the first network run.
 *
 *   bun scripts/check-rust.ts            local rustc (must match RUST_VERSION)
 *   bun scripts/check-rust.ts --remote   play.rust-lang.org, one request a second
 *   bun scripts/check-rust.ts --write    also rewrite each course's outputs.json
 *
 *   bun scripts/check-rust.ts --local    the local stages instead: build each
 *                                        lesson's project and run its Terminals
 *                                        (see check-projects.ts)
 *
 * Other flags: --any-version (skip the version checks, for the weekly stable
 * run), --root <dir> (default apps/web/src/content/courses),
 * --print-rust-version (for CI's toolchain install). With --local:
 * --course <course-slug> (one course),
 * --only <lesson-slug> (one lesson, on the project the earlier ones built),
 * --print-output (print what each Terminal printed, to paste into the
 * lesson), --write (save the last lesson's Cargo.lock files under the
 * course's project/, at their paths in bpe/).
 *
 * Checks: prose ```rust fences run, or fail with their compile_fail code as
 * the first error; Playground and Predict code likewise with `expect`. Each
 * exercise's solution passes every listed test (or prints the expected
 * output), and its starter compiles and fails the check (or fails to compile
 * with the code its fence names). Without --write, a stale outputs.json
 * fails: missing or extra code, a different success, or another Rust version.
 * Code that uses a crate the Playground offers (serde, rayon, …) is built
 * with cargo against pinned versions; the rest with bare rustc.
 */
import { execFile } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LessonCodeError,
  type LessonItem,
  parseLessonCode,
} from "../src/components/learn/lesson-code";
import { courseProject } from "../src/components/learn/project";
import { assembleTestProgram } from "../src/components/learn/runner/harness";
import {
  compareStdout,
  parseStderr,
  parseTestOutput,
  visibleStderr,
} from "../src/components/learn/runner/output";
import {
  codeHash,
  type RecordedOutput,
  type RunRequest,
  runRust,
} from "../src/components/learn/runner/playground";
import { RUST_VERSION } from "../src/components/learn/rust-version";
import {
  checkProjects,
  defaultTargetDir,
  locksIn,
  projectDir,
} from "./check-projects";

/** What a backend reports for one program. */
export type Execution = {
  success: boolean;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
};

export type Backend = {
  name: string;
  rustVersion: string;
  /** How many programs may run at once. */
  parallel: number;
  /** Throws `JobError` when the program could not be checked at all. */
  run(request: RunRequest): Promise<Execution>;
};

type Expectation =
  | { type: "runs" }
  | { type: "compile_fail"; code: string }
  /** Compiles, then panics. */
  | { type: "panics" }
  /** Every listed test runs and passes; none ignored. */
  | { type: "passes"; tests: string[] }
  | { type: "stdout"; expected: string }
  /** Compiles and fails the check, unless `compileFail` says it must not compile. */
  | {
      type: "starter";
      check: "tests" | "stdout";
      expected?: string;
      compileFail?: string;
    };

type Job = {
  file: string;
  line: number;
  label: string;
  request: RunRequest;
  expect: Expectation;
  /** Recorded in outputs.json, because the page can run this code. */
  record: boolean;
};

export type CheckResult = Job & {
  ok: boolean;
  detail: string;
  execution?: Execution;
};

/** A program the checker could not judge (rustc hung, the binary was killed). */
export class JobError extends Error {}
class UsageError extends Error {}

const BUILD_TIMEOUT_MS = 60_000;
const RUN_TIMEOUT_MS = 10_000;

/** Jobs for one lesson, in file order. */
export function lessonJobs(
  file: string,
  prose: ReturnType<typeof parseLessonCode>["prose"],
  items: LessonItem[],
): { jobs: Job[]; skipped: number } {
  const jobs: Job[] = [];
  let skipped = 0;
  for (const block of prose) {
    if (block.mode === "ignore") {
      skipped++;
      continue;
    }
    jobs.push({
      file,
      line: block.line,
      label: "prose block",
      request: { code: block.code, tests: false },
      expect:
        block.mode === "compile_fail" && block.errorCode
          ? { type: "compile_fail", code: block.errorCode }
          : { type: "runs" },
      record: false,
    });
  }
  for (const item of items) {
    if (item.kind === "playground" || item.kind === "predict") {
      const name = item.kind === "playground" ? "Playground" : "Predict";
      jobs.push({
        file,
        line: item.line,
        label: item.id ? `${name} "${item.id}"` : name,
        request: { code: item.code, tests: false },
        expect:
          item.expect === "panic"
            ? { type: "panics" }
            : item.expect
              ? { type: "compile_fail", code: item.expect }
              : { type: "runs" },
        record: !item.fresh,
      });
    } else if (item.kind === "exercise") {
      const tests = item.tests;
      const program = (code: string): RunRequest =>
        tests !== undefined
          ? { code: assembleTestProgram(code, tests), tests: true }
          : { code, tests: false };
      jobs.push({
        file,
        line: item.line,
        label: `Exercise "${item.id}" solution`,
        request: program(item.solution),
        expect:
          item.expected !== undefined
            ? { type: "stdout", expected: item.expected }
            : { type: "passes", tests: item.testNames ?? [] },
        record: false,
      });
      jobs.push({
        file,
        line: item.line,
        label: `Exercise "${item.id}" starter`,
        request: program(item.starter),
        expect: {
          type: "starter",
          check: item.check,
          expected: item.expected,
          compileFail: item.starterCompileFail,
        },
        record: !item.fresh,
      });
    }
  }
  return { jobs, skipped };
}

const firstErrorOf = (stderr: string) =>
  parseStderr(stderr).diagnostics.find((d) => d.level === "error");

const describeError = (stderr: string) => {
  const d = firstErrorOf(stderr);
  if (!d) return null;
  const at = d.line ? ` (line ${d.line})` : "";
  return `error${d.code ? `[${d.code}]` : ""}: ${d.message}${at}`;
};

const describeFailure = (e: Execution) => {
  if (e.timedOut) return "ran too long";
  const error = describeError(e.stderr);
  if (error) return `failed to compile: ${error}`;
  const panic = parseStderr(e.stderr).panic;
  if (panic) return `panicked: ${panic.message.split("\n")[0]}`;
  if (/^test result: FAILED/m.test(e.stdout)) return "tests failed";
  return "exited with an error";
};

const compiled = (e: Execution) => e.timedOut || !describeError(e.stderr);

/** Whether an execution meets a job's expectation, with a one-line reason. */
export function judge(
  expect: Expectation,
  e: Execution,
): { ok: boolean; detail: string } {
  const fail = (detail: string) => ({ ok: false, detail });
  switch (expect.type) {
    case "runs":
      return e.success
        ? { ok: true, detail: "runs" }
        : fail(`expected to run, but it ${describeFailure(e)}`);
    case "compile_fail": {
      // The page shows the first error only, so that one must be the lesson's.
      const first = firstErrorOf(e.stderr);
      if (first?.code === expect.code) {
        return { ok: true, detail: `fails with ${expect.code}` };
      }
      return fail(
        e.success
          ? `expected ${expect.code}, but it compiled and ran`
          : `expected ${expect.code} as the first error, but it ${describeFailure(e)}`,
      );
    }
    case "panics":
      return !e.success &&
        !e.timedOut &&
        compiled(e) &&
        parseStderr(e.stderr).panic
        ? { ok: true, detail: "panics" }
        : fail(
            `expected a panic, but it ${e.success ? "ran to the end" : describeFailure(e)}`,
          );
    case "passes": {
      if (!e.success)
        return fail(`expected to pass, but it ${describeFailure(e)}`);
      const report = parseTestOutput(e.stdout);
      const s = report.summary;
      if (!report.consistent || !s)
        return fail("test output could not be read");
      if (s.ignored > 0) return fail(`${s.ignored} test(s) ignored`);
      if (s.passed !== expect.tests.length) {
        return fail(
          `${s.passed} test(s) passed, but the checklist lists ${expect.tests.length}`,
        );
      }
      return { ok: true, detail: `passes ${s.passed} test(s)` };
    }
    case "stdout": {
      if (!e.success)
        return fail(`expected to run, but it ${describeFailure(e)}`);
      const c = compareStdout(e.stdout, expect.expected);
      if (c.ok) return { ok: true, detail: "prints the expected output" };
      const n = (c.firstDifference ?? 1) - 1;
      return fail(
        `output differs at line ${c.firstDifference}: expected ${JSON.stringify(c.expected.split("\n")[n] ?? "")}, got ${JSON.stringify(c.actual.split("\n")[n] ?? "")}`,
      );
    }
    case "starter":
      return judgeStarter(expect, e);
  }
}

function judgeStarter(
  expect: Extract<Expectation, { type: "starter" }>,
  e: Execution,
): { ok: boolean; detail: string } {
  if (expect.compileFail) {
    const first = firstErrorOf(e.stderr);
    return first?.code === expect.compileFail
      ? { ok: true, detail: `does not compile yet (${expect.compileFail})` }
      : {
          ok: false,
          detail: `starter should fail with ${expect.compileFail}, but it ${e.success ? "compiled and ran" : describeFailure(e)}`,
        };
  }
  if (!compiled(e)) {
    return {
      ok: false,
      detail: `starter does not compile: ${describeError(e.stderr)}. If that is intended, mark the fence \`rust starter compile_fail=EXXXX\`.`,
    };
  }
  if (e.timedOut) return { ok: false, detail: "starter ran too long" };
  if (expect.check === "tests") {
    if (e.success)
      return { ok: false, detail: "the starter already passes the checks" };
    const report = parseTestOutput(e.stdout);
    return report.consistent && (report.summary?.failed ?? 0) > 0
      ? {
          ok: true,
          detail: `does not pass yet (${report.summary?.failed} test(s) fail)`,
        }
      : {
          ok: false,
          detail: `starter ${describeFailure(e)} outside the tests`,
        };
  }
  if (!e.success) {
    return { ok: false, detail: `starter ${describeFailure(e)}` };
  }
  return compareStdout(e.stdout, expect.expected ?? "").ok
    ? { ok: false, detail: "the starter already prints the expected output" }
    : { ok: true, detail: "does not pass yet (different output)" };
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return out;
}

type Course = { dir: string; lessons: string[] };

async function findCourses(root: string): Promise<Course[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const courses: Course[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    const lessons = (await readdir(dir))
      .filter((f) => f.endsWith(".mdx"))
      .sort()
      .map((f) => join(dir, f));
    if (lessons.length > 0) courses.push({ dir, lessons });
  }
  return courses.sort((a, b) => a.dir.localeCompare(b.dir));
}

type Outputs = Record<string, RecordedOutput>;

/**
 * Keys missing from or extra in `recorded`, a changed success, and (unless
 * `anyVersion`) a different Rust version. Stdout is not compared: some
 * lessons print HashMap order on purpose, which changes from run to run.
 */
export function staleOutputs(
  recorded: Outputs,
  fresh: Outputs,
  anyVersion = false,
): string[] {
  const problems: string[] = [];
  for (const [key, value] of Object.entries(fresh)) {
    const old = recorded[key];
    const id = key.slice(0, 12);
    if (!old) problems.push(`missing output for ${id}`);
    else if (old.success !== value.success) {
      problems.push(`success changed for ${id}`);
    } else if (!anyVersion && old.rustVersion !== value.rustVersion) {
      problems.push(`${id} was recorded on Rust ${old.rustVersion}`);
    }
  }
  for (const key of Object.keys(recorded)) {
    if (!(key in fresh)) problems.push(`unused output ${key.slice(0, 12)}`);
  }
  return problems;
}

/** Drops what differs between identical runs (thread ids, test timings). */
export const stableText = (text: string) =>
  text
    .replace(/^(thread '[^']*') \(\d+\) panicked/gm, "$1 panicked")
    .replace(/; finished in [\d.]+s$/gm, "");

const sortKeys = (outputs: Outputs): Outputs =>
  Object.fromEntries(
    Object.entries(outputs).sort(([a], [b]) => a.localeCompare(b)),
  );

export type CourseReport = {
  course: string;
  results: CheckResult[];
  skipped: number;
  problems: string[];
  stale: string[];
  outputs: Outputs;
};

async function readOutputs(path: string): Promise<Outputs | string> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return {};
  }
  try {
    return JSON.parse(text) as Outputs;
  } catch (error) {
    return `${path} is not valid JSON: ${(error as Error).message}`;
  }
}

/** Checks every lesson in one course directory. */
export async function checkCourse(
  course: Course,
  backend: Backend,
  { base = process.cwd(), anyVersion = false } = {},
): Promise<CourseReport> {
  const problems: string[] = [];
  const jobs: Job[] = [];
  let skipped = 0;
  const ids = new Map<string, string>();

  for (const path of course.lessons) {
    const file = relative(base, path);
    try {
      const { prose, items } = parseLessonCode(
        await readFile(path, "utf8"),
        file,
      );
      for (const item of items) {
        if (!("id" in item) || !item.id) continue;
        const seen = ids.get(item.id);
        if (seen)
          problems.push(`${file}: id "${item.id}" is also used in ${seen}`);
        else ids.set(item.id, file);
      }
      const lesson = lessonJobs(file, prose, items);
      jobs.push(...lesson.jobs);
      skipped += lesson.skipped;
    } catch (error) {
      if (!(error instanceof LessonCodeError)) throw error;
      problems.push(error.message);
    }
  }

  const results = await mapLimit(
    jobs,
    backend.parallel,
    async (job): Promise<CheckResult> => {
      try {
        const execution = await backend.run(job.request);
        return { ...job, ...judge(job.expect, execution), execution };
      } catch (error) {
        if (!(error instanceof JobError)) throw error;
        return { ...job, ok: false, detail: error.message };
      }
    },
  );

  const outputs: Outputs = {};
  for (const r of results) {
    if (!r.record || !r.execution) continue;
    outputs[await codeHash(r.request.code)] = {
      stdout: stableText(r.execution.stdout),
      stderr: stableText(visibleStderr(r.execution.stderr)),
      success: r.execution.success,
      rustVersion: backend.rustVersion,
    };
  }

  const recorded = await readOutputs(join(course.dir, "outputs.json"));
  if (typeof recorded === "string") problems.push(recorded);

  return {
    course: relative(base, course.dir),
    results,
    skipped,
    problems,
    stale:
      typeof recorded === "string"
        ? []
        : staleOutputs(recorded, outputs, anyVersion),
    outputs: sortKeys(outputs),
  };
}

type Spawned = {
  code: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
};

function spawn(
  command: string,
  args: string[],
  cwd: string,
  timeout: number,
  env?: NodeJS.ProcessEnv,
): Promise<Spawned> {
  return new Promise((done, fail) => {
    execFile(
      command,
      args,
      { cwd, timeout, maxBuffer: 1024 * 1024, env },
      (error, stdout, stderr) => {
        const e = error as
          | (NodeJS.ErrnoException & { killed?: boolean; signal?: string })
          | null;
        if (e?.code === "ENOENT") {
          return fail(new Error(`${command} not found`));
        }
        done({
          code: e ? (typeof e.code === "number" ? e.code : 1) : 0,
          stdout: String(stdout),
          stderr: String(stderr),
          timedOut: Boolean(e?.killed),
        });
      },
    );
  });
}

/** Temp dirs of jobs in flight, removed on a fatal exit too. */
const tempDirs = new Set<string>();

/** The snippet package's manifest and lock (crates the Playground also offers). */
const PLAYGROUND_CRATE = fileURLToPath(
  new URL("./playground-crate/", import.meta.url),
);
/** Crate names from that manifest's [dependencies]. */
const SNIPPET_CRATES = (
  /\[dependencies\]\n([\s\S]*?)(?:\n\[|$)/.exec(
    readFileSync(join(PLAYGROUND_CRATE, "Cargo.toml"), "utf8"),
  )?.[1] ?? ""
)
  .split("\n")
  .flatMap((line) => /^([\w-]+)\s*=/.exec(line)?.[1] ?? []);
const USES_CRATE = new RegExp(`\\b(?:${SNIPPET_CRATES.join("|")})\\b`);
const CARGO_BUILD_TIMEOUT_MS = 10 * 60_000;

/**
 * Builds and runs code that uses one of `SNIPPET_CRATES` as the cargo
 * package `playground`, like the Playground does, with its committed lock
 * (`--locked`). One package at a fixed path for the whole run, so one job
 * at a time, and the shared target dir keeps one build of it.
 */
function cargoSnippets() {
  let pkg: Promise<string> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const targetDir = defaultTargetDir();
  const env = {
    ...process.env,
    CARGO_TARGET_DIR: targetDir,
    CARGO_TERM_COLOR: "never",
  };

  const setup = async () => {
    const dir = join(tmpdir(), "check-rust-work", "playground");
    await rm(dir, { recursive: true, force: true });
    tempDirs.add(dir);
    await mkdir(join(dir, "src"), { recursive: true });
    for (const name of ["Cargo.toml", "Cargo.lock"]) {
      await copyFile(join(PLAYGROUND_CRATE, name), join(dir, name));
    }
    return dir;
  };

  const runOne = async (code: string, tests: boolean): Promise<Execution> => {
    pkg ??= setup();
    const dir = await pkg;
    await writeFile(join(dir, "src/main.rs"), code);
    // Diagnostics rendered as text on stderr; artifact paths as JSON on stdout.
    const build = await spawn(
      "cargo",
      [
        tests ? "test" : "build",
        ...(tests ? ["--no-run"] : []),
        "--locked",
        "--message-format=json-render-diagnostics",
      ],
      dir,
      CARGO_BUILD_TIMEOUT_MS,
      env,
    );
    if (build.timedOut) {
      throw new JobError(
        `cargo did not finish in ${CARGO_BUILD_TIMEOUT_MS / 1000} s`,
      );
    }
    if (build.code !== 0) {
      return { success: false, stdout: "", stderr: build.stderr };
    }
    const executable = build.stdout
      .split("\n")
      .flatMap((line) => {
        try {
          const m = JSON.parse(line) as { executable?: string | null };
          return m.executable ? [m.executable] : [];
        } catch {
          return [];
        }
      })
      .at(-1);
    if (!executable) throw new JobError("cargo built no executable");
    const exec = await spawn(executable, [], dir, RUN_TIMEOUT_MS);
    return {
      success: exec.code === 0 && !exec.timedOut,
      stdout: exec.stdout,
      stderr: build.stderr + exec.stderr,
      timedOut: exec.timedOut,
    };
  };

  return (code: string, tests: boolean): Promise<Execution> => {
    const job = queue.then(() => runOne(code, tests));
    queue = job.catch(() => {});
    return job;
  };
}

async function localBackend(): Promise<Backend> {
  const version = await spawn(
    "rustc",
    ["--version"],
    process.cwd(),
    RUN_TIMEOUT_MS,
  ).catch(() => null);
  const match = version && /^rustc (\S+)/.exec(version.stdout);
  if (!match) {
    throw new UsageError(
      "rustc not found. Install Rust with rustup, or run with --remote.",
    );
  }
  const withCargo = cargoSnippets();
  return {
    name: "local rustc",
    rustVersion: match[1],
    parallel: Math.max(1, availableParallelism() - 1),
    async run({ code, tests }) {
      if (USES_CRATE.test(code)) return withCargo(code, tests);
      const dir = await mkdtemp(join(tmpdir(), "check-rust-"));
      tempDirs.add(dir);
      try {
        // Compile src/main.rs as crate `playground` from the temp dir, so
        // diagnostics read like the Playground's.
        await mkdir(join(dir, "src"));
        await writeFile(join(dir, "src/main.rs"), code);
        const args = [
          "--edition",
          "2024",
          "--crate-name",
          "playground",
          "-o",
          "main",
          "src/main.rs",
        ];
        const build = await spawn(
          "rustc",
          tests ? ["--test", ...args] : args,
          dir,
          BUILD_TIMEOUT_MS,
        );
        if (build.timedOut) {
          throw new JobError(
            `rustc did not finish in ${BUILD_TIMEOUT_MS / 1000} s`,
          );
        }
        if (build.code !== 0) {
          return { success: false, stdout: "", stderr: build.stderr };
        }
        const exec = await spawn(join(dir, "main"), [], dir, RUN_TIMEOUT_MS);
        return {
          success: exec.code === 0 && !exec.timedOut,
          stdout: exec.stdout,
          stderr: build.stderr + exec.stderr,
          timedOut: exec.timedOut,
        };
      } finally {
        tempDirs.delete(dir);
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}

const REMOTE_GAP_MS = 1_000;

export async function remoteBackend(): Promise<Backend> {
  const meta = (await fetch("https://play.rust-lang.org/meta/versions")
    .then((res) => res.json())
    .catch(() => null)) as { stable?: { rustc?: { version?: string } } } | null;
  const rustVersion = meta?.stable?.rustc?.version;
  if (!rustVersion) {
    throw new UsageError(
      "The Playground is unreachable (could not read its Rust version). Try again later.",
    );
  }
  let nextAt = Date.now() + REMOTE_GAP_MS;
  return {
    name: "play.rust-lang.org",
    rustVersion,
    // One request at a time, at least a second apart: it is a shared, free service.
    parallel: 1,
    async run(request) {
      const wait = nextAt - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      const result = await runRust(request);
      nextAt = Date.now() + REMOTE_GAP_MS;
      switch (result.kind) {
        case "success":
          return {
            success: true,
            stdout: result.stdout,
            stderr: result.stderr,
          };
        case "compile-error":
        case "test-failure":
        case "runtime-error":
          return {
            success: false,
            stdout: result.stdout,
            stderr: result.stderr,
          };
        case "timeout":
          return { success: false, stdout: "", stderr: "", timedOut: true };
        case "output-limit":
          throw new JobError("printed more output than the Playground keeps");
        default:
          throw new UsageError(
            `The Playground is unreachable (${"reason" in result ? result.reason : result.kind}). Try again later.`,
          );
      }
    },
  };
}

/** Path for messages: relative when inside the working directory. */
const shown = (path: string) => {
  const rel = relative(process.cwd(), path);
  return rel === "" ? "." : rel.startsWith("..") ? path : rel;
};

const DEFAULT_ROOT = fileURLToPath(
  new URL("../src/content/courses", import.meta.url),
);

function parseArgs(argv: string[]) {
  const flags = [
    "--remote",
    "--write",
    "--any-version",
    "--print-rust-version",
    "--local",
    "--print-output",
  ];
  let root: string | null = null;
  let only: string | undefined;
  let course: string | undefined;
  const set = new Set<string>();
  const argValue = (i: number, what: string) => {
    const value = argv[i];
    if (!value || value.startsWith("--")) {
      throw new UsageError(`${argv[i - 1]} needs ${what}.`);
    }
    return value;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--root") {
      root = resolve(argValue(++i, "a directory"));
    } else if (arg === "--only") {
      only = argValue(++i, "a lesson slug");
    } else if (arg === "--course") {
      course = argValue(++i, "a course slug");
    } else if (flags.includes(arg)) {
      set.add(arg);
    } else {
      throw new UsageError(`Unknown argument: ${arg}`);
    }
  }
  const local = set.has("--local");
  if (local && set.has("--remote")) {
    throw new UsageError("--local runs cargo on this machine; drop --remote.");
  }
  if (!local && (only !== undefined || set.has("--print-output"))) {
    throw new UsageError("--only and --print-output go with --local.");
  }
  return {
    remote: set.has("--remote"),
    write: set.has("--write"),
    anyVersion: set.has("--any-version"),
    printVersion: set.has("--print-rust-version"),
    local,
    only,
    course,
    printOutput: set.has("--print-output"),
    root: root ?? DEFAULT_ROOT,
    rootGiven: root !== null,
  };
}

/** `--local`: each course's local lessons, built and run as a learner would. */
async function mainLocal(
  courses: Course[],
  args: ReturnType<typeof parseArgs>,
): Promise<number> {
  let failed = 0;
  for (const course of courses) {
    const report = await checkProjects(course.lessons, {
      courseDir: course.dir,
      targetDir: defaultTargetDir(),
      only: args.only,
    });
    let file = "";
    for (const r of report.results) {
      if (r.file !== file) {
        file = r.file;
        console.log(file);
      }
      console.log(
        `  ${r.ok ? "ok  " : "FAIL"}  line ${String(r.line).padEnd(4)} ${r.label}: ${r.detail}`,
      );
      if (args.printOutput) {
        for (const line of r.output ?? []) console.log(`        | ${line}`);
      }
    }
    for (const p of report.problems) console.log(`FAIL  ${p}`);
    const bad =
      report.results.filter((r) => !r.ok).length + report.problems.length;
    failed += bad;
    if (args.write && Object.keys(report.locks).length > 0) {
      if (bad === 0 && !args.only) {
        for (const [lock, text] of Object.entries(report.locks)) {
          const path = join(projectDir(course.dir), lock);
          await mkdir(dirname(path), { recursive: true });
          await writeFile(path, text);
          console.log(`\nWrote ${shown(path)}`);
        }
        // A crate the lessons no longer build keeps no lock.
        for (const lock of await locksIn(projectDir(course.dir))) {
          if (lock in report.locks) continue;
          await rm(join(projectDir(course.dir), lock));
          console.log(`\nRemoved ${shown(join(projectDir(course.dir), lock))}`);
        }
      } else {
        console.log(
          "\nNot writing Cargo.lock while checks fail or with --only.",
        );
      }
    }
    console.log(
      `\n${shown(course.dir)}: ${report.results.length} Terminal checks, ${bad} failed.`,
    );
  }
  return failed > 0 ? 1 : 0;
}

/** The CLI. `makeBackend` replaces the rustc/Playground backend in tests. */
export async function main(
  argv: string[],
  makeBackend?: () => Promise<Backend>,
): Promise<number> {
  const args = parseArgs(argv);
  if (args.printVersion) {
    console.log(RUST_VERSION);
    return 0;
  }

  const shownRoot = shown(args.root);
  const rootExists = await stat(args.root)
    .then((s) => s.isDirectory())
    .catch(() => false);
  if (!rootExists) {
    if (args.rootGiven) throw new UsageError(`${shownRoot} does not exist.`);
    // Before the first course lands the folder is absent; a GitHub warning
    // keeps a later rename from passing silently.
    console.log(
      `::warning::No course folder at ${shownRoot}; nothing checked.`,
    );
    return 0;
  }
  const courses = (await findCourses(args.root)).filter(
    (c) => !args.course || basename(c.dir) === args.course,
  );
  if (args.course && courses.length === 0) {
    throw new UsageError(`No course "${args.course}" under ${shownRoot}.`);
  }
  if (courses.length === 0) {
    console.log(`No lessons under ${shownRoot}; nothing to check.`);
    return 0;
  }

  // A course whose project has no Rust in it needs no compiler here.
  if (
    args.local &&
    courses.every((c) => courseProject(basename(c.dir)).marker !== "Cargo.toml")
  ) {
    return mainLocal(courses, args);
  }

  const backend = makeBackend
    ? await makeBackend()
    : args.remote
      ? await remoteBackend()
      : await localBackend();
  if (backend.rustVersion !== RUST_VERSION) {
    const message = `${backend.name} is Rust ${backend.rustVersion}; the course pins ${RUST_VERSION} (src/components/learn/rust-version.ts).`;
    if (!args.anyVersion) {
      throw new UsageError(`${message} Use --any-version to check anyway.`);
    }
    console.warn(`Note: ${message}`);
  }
  if (args.local) {
    console.log(`Checking local lessons with Rust ${backend.rustVersion}\n`);
    return mainLocal(courses, args);
  }
  console.log(`Checking with ${backend.name}, Rust ${backend.rustVersion}\n`);

  let failed = 0;
  for (const course of courses) {
    const report = await checkCourse(course, backend, {
      anyVersion: args.anyVersion,
    });
    let file = "";
    for (const r of report.results) {
      if (r.file !== file) {
        file = r.file;
        console.log(file);
      }
      console.log(
        `  ${r.ok ? "ok  " : "FAIL"}  line ${String(r.line).padEnd(4)} ${r.label}: ${r.detail}`,
      );
    }
    for (const p of report.problems) console.log(`FAIL  ${p}`);
    const bad =
      report.results.filter((r) => !r.ok).length + report.problems.length;
    failed += bad;

    const outputsPath = join(course.dir, "outputs.json");
    if (args.write) {
      if (bad === 0) {
        await writeFile(
          outputsPath,
          `${JSON.stringify(report.outputs, null, 2)}\n`,
        );
        console.log(`\nWrote ${shown(outputsPath)}`);
      } else {
        console.log("\nNot writing outputs.json while checks fail.");
      }
    } else if (report.stale.length > 0) {
      failed += 1;
      console.log(
        `\nFAIL  ${shown(outputsPath)} is stale (${report.stale.join("; ")}). Run with --write.`,
      );
    }
    console.log(
      `\n${report.course}: ${report.results.length} checks, ${bad} failed, ${report.skipped} ignored blocks.`,
    );
  }
  return failed > 0 ? 1 : 0;
}

if (import.meta.main) {
  const cleanUp = () => {
    for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  };
  main(process.argv.slice(2))
    .then((code) => {
      cleanUp();
      process.exit(code);
    })
    .catch((error) => {
      console.error(error instanceof UsageError ? error.message : error);
      cleanUp();
      process.exit(2);
    });
}
