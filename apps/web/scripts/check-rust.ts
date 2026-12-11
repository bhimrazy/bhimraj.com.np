/**
 * Checks the Rust in course lessons and records the outputs the lesson page
 * shows before the first network run.
 *
 *   bun scripts/check-rust.ts            local rustc (must match RUST_VERSION)
 *   bun scripts/check-rust.ts --remote   play.rust-lang.org, one request a second
 *   bun scripts/check-rust.ts --write    also rewrite each course's outputs.json
 *
 * Other flags: --any-version (skip the rustc version check, for the weekly
 * stable run), --root <dir> (default apps/web/src/content/courses),
 * --print-rust-version (for CI's toolchain install).
 *
 * Checks: prose ```rust fences run (or fail with their compile_fail code);
 * Playground and Predict code runs (or fails with `expect`); each exercise's
 * solution passes and its starter does not. Without --write, a stale
 * outputs.json (missing or extra code, or a different success) fails.
 */
import { execFile } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LessonCodeError,
  type LessonItem,
  parseLessonCode,
} from "../src/components/learn/lesson-code";
import { assembleTestProgram } from "../src/components/learn/runner/harness";
import {
  compareStdout,
  parseStderr,
  visibleStderr,
} from "../src/components/learn/runner/output";
import {
  codeHash,
  type RecordedOutput,
  type RunRequest,
  runRust,
} from "../src/components/learn/runner/playground";
import { RUST_VERSION } from "../src/components/learn/rust-version";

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
  run(request: RunRequest): Promise<Execution>;
};

type Expectation =
  | { type: "runs" }
  /** All tests pass. */
  | { type: "passes" }
  | { type: "compile_fail"; code: string }
  | { type: "stdout"; expected: string }
  | { type: "not-passing"; expected?: string };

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
        expect: item.expect
          ? { type: "compile_fail", code: item.expect }
          : { type: "runs" },
        record: true,
      });
    } else if (item.kind === "exercise") {
      const program = (code: string): RunRequest =>
        item.tests !== undefined
          ? { code: assembleTestProgram(code, item.tests), tests: true }
          : { code, tests: false };
      const stdout = item.expected;
      jobs.push({
        file,
        line: item.line,
        label: `Exercise "${item.id}" solution`,
        request: program(item.solution),
        expect:
          stdout !== undefined
            ? { type: "stdout", expected: stdout }
            : { type: "passes" },
        record: false,
      });
      jobs.push({
        file,
        line: item.line,
        label: `Exercise "${item.id}" starter`,
        request: program(item.starter),
        expect: { type: "not-passing", expected: stdout },
        record: true,
      });
    }
  }
  return { jobs, skipped };
}

const firstError = (stderr: string) => {
  const d = parseStderr(stderr).diagnostics.find((x) => x.level === "error");
  if (!d) return null;
  const at = d.line ? ` (line ${d.line})` : "";
  return `error${d.code ? `[${d.code}]` : ""}: ${d.message}${at}`;
};

const describeFailure = (e: Execution) => {
  if (e.timedOut) return "ran too long";
  const error = firstError(e.stderr);
  if (error) return `failed to compile: ${error}`;
  const panic = parseStderr(e.stderr).panic;
  if (panic) return `panicked: ${panic.message.split("\n")[0]}`;
  if (/^test result: FAILED/m.test(e.stdout)) return "tests failed";
  return "exited with an error";
};

/** Whether an execution meets a job's expectation, with a one-line reason. */
export function judge(
  expect: Expectation,
  e: Execution,
): { ok: boolean; detail: string } {
  switch (expect.type) {
    case "runs":
    case "passes":
      return e.success
        ? { ok: true, detail: expect.type === "runs" ? "runs" : "passes" }
        : {
            ok: false,
            detail: `expected to run, but it ${describeFailure(e)}`,
          };
    case "compile_fail": {
      const codes = parseStderr(e.stderr)
        .diagnostics.filter((d) => d.level === "error")
        .map((d) => d.code);
      if (codes.includes(expect.code)) {
        return { ok: true, detail: `fails with ${expect.code}` };
      }
      return {
        ok: false,
        detail: e.success
          ? `expected ${expect.code}, but it compiled and ran`
          : `expected ${expect.code}, but it ${describeFailure(e)}`,
      };
    }
    case "stdout": {
      if (!e.success) {
        return {
          ok: false,
          detail: `expected to run, but it ${describeFailure(e)}`,
        };
      }
      const c = compareStdout(e.stdout, expect.expected);
      if (c.ok) return { ok: true, detail: "prints the expected output" };
      const n = (c.firstDifference ?? 1) - 1;
      return {
        ok: false,
        detail: `output differs at line ${c.firstDifference}: expected ${JSON.stringify(c.expected.split("\n")[n] ?? "")}, got ${JSON.stringify(c.actual.split("\n")[n] ?? "")}`,
      };
    }
    case "not-passing": {
      // Failing to compile and failing the checks both count as not passing.
      const passes =
        e.success &&
        (expect.expected === undefined ||
          compareStdout(e.stdout, expect.expected).ok);
      return passes
        ? { ok: false, detail: "the starter already passes the check" }
        : {
            ok: true,
            detail: `does not pass yet (${e.success ? "different output" : describeFailure(e)})`,
          };
    }
  }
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
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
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

/** Keys missing from or extra in `recorded`, or whose success changed. */
export function staleOutputs(recorded: Outputs, fresh: Outputs): string[] {
  const problems: string[] = [];
  for (const [key, value] of Object.entries(fresh)) {
    const old = recorded[key];
    if (!old) problems.push(`missing output for ${key.slice(0, 12)}`);
    else if (old.success !== value.success) {
      problems.push(`success changed for ${key.slice(0, 12)}`);
    }
  }
  for (const key of Object.keys(recorded)) {
    if (!(key in fresh)) problems.push(`unused output ${key.slice(0, 12)}`);
  }
  return problems;
}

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

/** Checks every lesson in one course directory. */
export async function checkCourse(
  course: Course,
  backend: Backend,
  base = process.cwd(),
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

  const results = await mapLimit(jobs, backend.parallel, async (job) => {
    const execution = await backend.run(job.request);
    return { ...job, ...judge(job.expect, execution), execution };
  });

  const outputs: Outputs = {};
  for (const r of results) {
    if (!r.record || !r.execution) continue;
    outputs[await codeHash(r.request.code)] = {
      stdout: r.execution.stdout,
      stderr: visibleStderr(r.execution.stderr),
      success: r.execution.success,
      rustVersion: backend.rustVersion,
    };
  }

  const recorded: Outputs = await readFile(
    join(course.dir, "outputs.json"),
    "utf8",
  )
    .then((text) => JSON.parse(text) as Outputs)
    .catch(() => ({}));

  return {
    course: relative(base, course.dir),
    results,
    skipped,
    problems,
    stale: staleOutputs(recorded, outputs),
    outputs: sortKeys(outputs),
  };
}

function run(
  command: string,
  args: string[],
  cwd: string,
): Promise<{
  code: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}> {
  return new Promise((done, fail) => {
    execFile(
      command,
      args,
      { cwd, timeout: RUN_TIMEOUT_MS, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        const e = error as
          | (NodeJS.ErrnoException & { killed?: boolean })
          | null;
        if (e?.code === "ENOENT")
          return fail(new Error(`${command} not found`));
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

async function localBackend(): Promise<Backend> {
  const version = await run("rustc", ["--version"], process.cwd()).catch(
    () => null,
  );
  const match = version && /^rustc (\S+)/.exec(version.stdout);
  if (!match) {
    throw new UsageError(
      "rustc not found. Install Rust with rustup, or run with --remote.",
    );
  }
  return {
    name: "local rustc",
    rustVersion: match[1],
    parallel: Math.max(1, availableParallelism() - 1),
    async run({ code, tests }) {
      const dir = await mkdtemp(join(tmpdir(), "check-rust-"));
      try {
        // Compile src/main.rs from the temp dir so paths in diagnostics
        // read like the Playground's.
        await mkdir(join(dir, "src"));
        await writeFile(join(dir, "src/main.rs"), code);
        const args = ["--edition", "2024", "-o", "main", "src/main.rs"];
        const build = await run(
          "rustc",
          tests ? ["--test", ...args] : args,
          dir,
        );
        if (build.code !== 0) {
          return { success: false, stdout: "", stderr: build.stderr };
        }
        const exec = await run(join(dir, "main"), [], dir);
        return {
          success: exec.code === 0 && !exec.timedOut,
          stdout: exec.stdout,
          stderr: build.stderr + exec.stderr,
          timedOut: exec.timedOut,
        };
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}

const REMOTE_GAP_MS = 1_000;

export async function remoteBackend(): Promise<Backend> {
  const res = await fetch("https://play.rust-lang.org/meta/versions");
  const meta = (await res.json().catch(() => null)) as {
    stable?: { rustc?: { version?: string } };
  } | null;
  let nextAt = Date.now() + REMOTE_GAP_MS;
  return {
    name: "play.rust-lang.org",
    rustVersion: meta?.stable?.rustc?.version ?? "unknown",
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
          return {
            success: false,
            stdout: "",
            stderr: "printed too much output",
          };
        default:
          throw new UsageError(
            `The Playground is unreachable (${"reason" in result ? result.reason : result.kind}). Try again later.`,
          );
      }
    },
  };
}

class UsageError extends Error {}

function parseArgs(argv: string[]) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const rootAt = argv.indexOf("--root");
  const known = [
    "--remote",
    "--write",
    "--any-version",
    "--root",
    "--print-rust-version",
  ];
  const unknown = [...flags].filter((f) => !known.includes(f));
  if (unknown.length > 0)
    throw new UsageError(`Unknown flag: ${unknown.join(", ")}`);
  return {
    remote: flags.has("--remote"),
    write: flags.has("--write"),
    anyVersion: flags.has("--any-version"),
    printVersion: flags.has("--print-rust-version"),
    root:
      rootAt === -1
        ? fileURLToPath(new URL("../src/content/courses", import.meta.url))
        : resolve(argv[rootAt + 1]),
  };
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

  const courses = await findCourses(args.root);
  if (courses.length === 0) {
    console.log(
      `No lessons under ${relative(process.cwd(), args.root)}; nothing to check.`,
    );
    return 0;
  }

  const backend = makeBackend
    ? await makeBackend()
    : args.remote
      ? await remoteBackend()
      : await localBackend();
  if (backend.rustVersion !== RUST_VERSION) {
    const message = `${backend.name} is Rust ${backend.rustVersion}; the course pins ${RUST_VERSION} (src/components/learn/rust-version.ts).`;
    if (!args.anyVersion && !args.remote) throw new UsageError(message);
    console.warn(`Note: ${message}`);
  }
  console.log(`Checking with ${backend.name}, Rust ${backend.rustVersion}\n`);

  let failed = 0;
  for (const course of courses) {
    const report = await checkCourse(course, backend);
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
        console.log(`\nWrote ${relative(process.cwd(), outputsPath)}`);
      } else {
        console.log("\nNot writing outputs.json while checks fail.");
      }
    } else if (report.stale.length > 0) {
      failed += 1;
      console.log(
        `\nFAIL  ${relative(process.cwd(), outputsPath)} is stale (${report.stale.join("; ")}). Run with --write.`,
      );
    }
    console.log(
      `\n${report.course}: ${report.results.length} checks, ${bad} failed, ${report.skipped} ignored blocks.`,
    );
  }
  return failed > 0 ? 1 : 0;
}

if (import.meta.main) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error instanceof UsageError ? error.message : error);
      process.exit(2);
    });
}
