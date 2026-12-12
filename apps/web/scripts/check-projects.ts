/**
 * The local half of `check-rust.ts` (`--local`): builds each local lesson's
 * project from the `<Files>` blocks and runs its `<Terminal>` commands, as a
 * learner would on their own machine.
 *
 * For each lesson with a Terminal, in course order:
 *   1. A fresh folder, at the same path on every run so cargo's build cache
 *      stays one entry per lesson. If earlier lessons built a project, it is written
 *      to `bpe/` and commands start there; otherwise they start in the empty
 *      folder, so `cargo new bpe` works.
 *   2. The course's committed `project/Cargo.lock`, if there is one, is
 *      copied in once the crate exists, so every lesson builds with the same
 *      crate versions. cargo drops the entries a lesson doesn't use.
 *   3. The lesson's blocks in page order: Files are written; each Terminal
 *      (unless `ignore`) runs its commands without a shell, stdout and stderr
 *      into one file so their order is kept, then is judged.
 *
 * A Terminal passes when every command but the last exits 0; the last exits
 * 0, or `exit`, or nonzero when `expect` is set; the first error has the
 * `expect` code; and the `text output` fence matches.
 *
 * Output matching: both sides drop CRLF, ANSI colours, leading and trailing
 * spaces and blank lines. Each expected line must match a later actual line,
 * in order; actual lines in between are skipped, so a lesson can leave out
 * `Compiling …` lines and absolute paths. In an expected line, `[..]`
 * matches any text within that line (cargo's own test convention): use it
 * for timings, paths and versions. Nothing asserts a speed-up.
 */
import { spawn } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  open,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path";
import { fileURLToPath } from "node:url";
import {
  LessonCodeError,
  type LessonItem,
  parseLessonCode,
  splitCommand,
  type TerminalItem,
} from "../src/components/learn/lesson-code";
import {
  applyFiles,
  type LessonFiles,
  type ProjectFile,
  pathClash,
  projectBefore,
} from "../src/components/learn/project";
import { parseStderr } from "../src/components/learn/runner/output";

/** The folder lesson 5.1's `cargo new bpe` creates; Files paths start there. */
const CRATE_DIR = "bpe";

const COMMAND_TIMEOUT_MS = 10 * 60_000;
/** For a whole `--local` run; CI's job timeout leaves room for two runs. */
export const RUN_BUDGET_MS = 20 * 60_000;
const OUTPUT_LIMIT = 1024 * 1024;

/**
 * Programs a Terminal may run in CI, and the first argument each needs: a
 * check on what lessons ask for, not a sandbox. cargo runs build scripts
 * and the lesson's own code, and python runs what it is given; the CI job
 * (read-only token, throwaway runner) is the only boundary.
 */
const ALLOWED: Record<string, string[]> = {
  cargo: ["new", "init", "add", "build", "check", "run", "test", "--version"],
  rustc: ["--version"],
  maturin: ["develop", "build"],
  python: ["-m", "-c"],
  python3: ["-m", "-c"],
};

// Files lessons download from this repo: the checker copies the checkout's copy (paths from apps/web) instead of fetching.
const DOWNLOADS: Record<string, string> = {
  "https://raw.githubusercontent.com/bhimrazy/bhimraj.com.np/main/apps/web/data/rust/corpus.txt":
    "data/rust/corpus.txt",
};

/** apps/web, where `DOWNLOADS` paths start. */
const WEB_ROOT = fileURLToPath(new URL("../", import.meta.url));

/**
 * For `curl -L -o <file> <url>` with a known URL: the file name and the
 * repo path to copy. Null for any other curl.
 */
export function download(
  words: string[],
): { name: string; source: string } | null {
  const [program, follow, out, name, url, ...rest] = words;
  if (program !== "curl" || follow !== "-L" || out !== "-o" || rest.length) {
    return null;
  }
  // hasOwn: a URL like "constructor" must not reach Object's prototype.
  const source = Object.hasOwn(DOWNLOADS, url) ? DOWNLOADS[url] : undefined;
  if (!source || !name || /[\\/]/.test(name) || name.startsWith(".")) {
    return null;
  }
  return { name, source };
}

/** A path that leaves the project folder: absolute, or with a `..` part. */
const OUTSIDE = /^(?:\/|[A-Za-z]:[\\/]|\\)|(?:^|[\\/])\.\.(?:[\\/]|$)/;

/** Why `words` may not run in CI, or null when it may. */
export function disallowed(words: string[]): string | null {
  const [program, first, ...rest] = words;
  // cd is checked against the work folder when it runs; `cd ..` is fine.
  if (program === "cd") {
    return words.length === 2 ? null : "cd takes one folder";
  }
  if (program === "curl") {
    return download(words)
      ? null
      : "curl may only fetch a file this repo serves, as curl -L -o <file> <url>";
  }
  const allowed = ALLOWED[program];
  if (!allowed) {
    return `${program} is not one of ${["cd", ...Object.keys(ALLOWED)].join(", ")}`;
  }
  if (!allowed.includes(first)) {
    return `${program} may run only ${allowed.join(", ")}`;
  }
  // `--manifest-path=../x` hides the path after `=`.
  const outside = rest.find((w) => w.split("=").some((p) => OUTSIDE.test(p)));
  if (program !== "python" && program !== "python3" && outside) {
    return `"${outside}" points outside the project`;
  }
  return null;
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI escapes start with ESC.
const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g;

/** Output as compared: no colours, no CRLF, lines trimmed, blank lines dropped. */
export function normalizeOutput(text: string): string[] {
  return text
    .replace(ANSI, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const lineMatcher = (expected: string) =>
  new RegExp(
    `^${expected
      .split("[..]")
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}$`,
  );

/**
 * Whether every expected line matches a later actual line, in order. On a
 * miss, `missing` is the first expected line not found.
 */
export function matchOutput(
  expected: string,
  actual: string,
): { ok: true; lines: number } | { ok: false; missing: string } {
  const want = normalizeOutput(expected);
  const got = normalizeOutput(actual);
  let at = 0;
  for (const line of want) {
    const re = lineMatcher(line);
    while (at < got.length && !re.test(got[at])) at++;
    if (at === got.length) return { ok: false, missing: line };
    at++;
  }
  return { ok: true, lines: want.length };
}

/** One command's result: exit code, and stdout and stderr interleaved. */
export type CommandRun = {
  command: string;
  code: number;
  output: string;
  timedOut: boolean;
  /** Set when a signal ended it (a crash, or the output cap). */
  signal?: string;
  /** Printed more than the cap and was stopped. */
  tooLong?: boolean;
};

const isCd = (command: string) => command.trim().split(/\s+/)[0] === "cd";

const firstError = (output: string) =>
  parseStderr(output).diagnostics.find((d) => d.level === "error");

const lastLines = (output: string, n = 6) =>
  normalizeOutput(output).slice(-n).join(" ⏎ ");

/** Whether a Terminal's runs meet what it shows, with a one-line reason. */
export function judgeTerminal(
  item: Pick<TerminalItem, "commands" | "output" | "expect" | "exit">,
  runs: CommandRun[],
): { ok: boolean; detail: string } {
  const fail = (detail: string) => ({ ok: false, detail });
  const slow = runs.find((r) => r.timedOut);
  if (slow) return fail(`\`${slow.command}\` ran too long`);
  const long = runs.find((r) => r.tooLong);
  if (long) {
    return fail(`\`${long.command}\` printed more than ${OUTPUT_LIMIT} bytes`);
  }
  const killed = runs.find((r) => r.signal);
  if (killed)
    return fail(`\`${killed.command}\` was killed by ${killed.signal}`);
  // Only the Terminal's last command may fail on purpose; a run that
  // stopped early ended on an earlier one.
  const planned = item.commands.filter((c) => !isCd(c)).length;
  const early = runs.length < planned;
  for (const run of early ? runs : runs.slice(0, -1)) {
    if (run.code !== 0) {
      return fail(
        `\`${run.command}\` exited with ${run.code}: ${lastLines(run.output)}`,
      );
    }
  }
  if (early) return fail("not every command ran");
  const last = runs.at(-1);
  if (!last) return { ok: true, detail: "nothing to run" };
  const output = runs.map((r) => r.output).join("\n");

  const wantsFailure = item.exit !== undefined || item.expect !== undefined;
  if (item.exit !== undefined && last.code !== item.exit) {
    return fail(
      `expected \`${last.command}\` to exit with ${item.exit}, got ${last.code}: ${lastLines(last.output)}`,
    );
  }
  if (!wantsFailure && last.code !== 0) {
    return fail(
      `\`${last.command}\` exited with ${last.code}: ${lastLines(last.output)}`,
    );
  }
  if (wantsFailure && last.code === 0) {
    return fail(`expected \`${last.command}\` to fail, but it exited with 0`);
  }
  if (item.expect) {
    const first = firstError(output);
    if (first?.code !== item.expect) {
      return fail(
        `expected ${item.expect} as the first error, got ${first ? `${first.code ?? "an error"}: ${first.message}` : "no error"}`,
      );
    }
  }
  if (item.output !== undefined) {
    const match = matchOutput(item.output, output);
    if (!match.ok) {
      return fail(
        `output has no line matching ${JSON.stringify(match.missing)} (in order). Run with --only <lesson> --print-output to see it.`,
      );
    }
    return { ok: true, detail: `output matches ${match.lines} line(s)` };
  }
  return {
    ok: true,
    detail: item.expect ? `fails with ${item.expect}` : "runs",
  };
}

/** `stage`, `order` and `optional` from a lesson's frontmatter. */
export function lessonPlace(
  source: string,
): { stage: number; order: number; optional: boolean } | null {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1];
  const num = (key: string) =>
    Number(new RegExp(`^${key}:\\s*(\\d+)\\s*$`, "m").exec(front ?? "")?.[1]);
  const stage = num("stage");
  const order = num("order");
  if (!front || !stage || !order) return null;
  return { stage, order, optional: /^optional:\s*true\s*$/m.test(front) };
}

/** Variables passed to lesson commands: what cargo needs, nothing private. */
const PASSED_ENV = [
  "PATH",
  "HOME",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "SYSTEMROOT",
  "TMPDIR",
  "TEMP",
  "TMP",
  "LANG",
  "CARGO_HOME",
  "RUSTUP_HOME",
  "RUSTUP_TOOLCHAIN",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
];

function commandEnv(targetDir: string): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (!PASSED_ENV.includes(key)) delete env[key];
  }
  return Object.assign(env, {
    // Shared, so dependencies build once for the whole course.
    CARGO_TARGET_DIR: targetDir,
    CARGO_TERM_COLOR: "never",
    // One test at a time: libtest then prints tests in name order.
    RUST_TEST_THREADS: "1",
  });
}

/** Runs one command; throws an ENOENT error when the program isn't installed. */
export type Runner = (
  words: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
) => Promise<Omit<CommandRun, "command">>;

/**
 * Runs one command with stdout and stderr in one file, so lines keep their
 * order. In its own process group, so a timeout also stops what it started
 * (cargo's rustc, the test binary).
 */
export const runCommand: Runner = async (words, cwd, env, timeoutMs) => {
  const logs = await mkdtemp(join(tmpdir(), "check-rust-log-"));
  const logFile = join(logs, "output.log");
  const log = await open(logFile, "w+");
  try {
    const end = await new Promise<{
      code: number;
      signal?: string;
      timedOut: boolean;
      tooLong: boolean;
    }>((done, fail) => {
      const child = spawn(words[0], words.slice(1), {
        cwd,
        env,
        stdio: ["ignore", log.fd, log.fd],
        detached: true,
      });
      let timedOut = false;
      let tooLong = false;
      const stop = () => {
        try {
          if (child.pid) process.kill(-child.pid, "SIGKILL");
        } catch {
          // Already gone.
        }
      };
      const timer = setTimeout(() => {
        timedOut = true;
        stop();
      }, timeoutMs);
      // Stops a command that floods the log instead of reading it all later.
      const watch = setInterval(() => {
        log.stat().then(
          ({ size }) => {
            if (size > OUTPUT_LIMIT) {
              tooLong = true;
              stop();
            }
          },
          () => {},
        );
      }, 250);
      const clear = () => {
        clearTimeout(timer);
        clearInterval(watch);
      };
      child.on("error", (error) => {
        clear();
        fail(error);
      });
      child.on("close", (code, signal) => {
        clear();
        done({
          code: code ?? 1,
          ...(signal && !timedOut && !tooLong ? { signal } : {}),
          timedOut,
          tooLong,
        });
      });
    });
    const buffer = Buffer.alloc(OUTPUT_LIMIT);
    const { bytesRead } = await log.read(buffer, 0, OUTPUT_LIMIT, 0);
    return { ...end, output: buffer.subarray(0, bytesRead).toString("utf8") };
  } finally {
    await log.close();
    await rm(logs, { recursive: true, force: true });
  }
};

export type ProjectResult = {
  file: string;
  line: number;
  label: string;
  ok: boolean;
  detail: string;
  /** Normalised output, kept for `--print-output`. */
  output?: string[];
};

export type ProjectLesson = LessonFiles & {
  file: string;
  items: LessonItem[];
};

async function writeProject(crate: string, files: ProjectFile[]) {
  for (const file of files) {
    const path = join(crate, file.path);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(
      path,
      file.code.endsWith("\n") ? file.code : `${file.code}\n`,
    );
  }
}

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

export type LessonOptions = {
  targetDir: string;
  /** Where `DOWNLOADS` paths start; apps/web unless a test says otherwise. */
  webRoot?: string;
  lockfile: string | null;
  run: Runner;
  /** `Date.now()` after which no command starts. */
  deadline: number;
};

/** Runs one lesson's Terminals in the empty folder `work`; one result per Terminal. */
export async function checkLesson(
  lesson: ProjectLesson,
  lessons: LessonFiles[],
  { targetDir, lockfile, run, deadline, webRoot = WEB_ROOT }: LessonOptions,
  work: string,
): Promise<ProjectResult[]> {
  const crate = join(work, CRATE_DIR);
  const before = projectBefore(lessons, lesson.slug);
  // The page's "Project so far" is built from Files blocks alone, so a file
  // only a command made (`cargo new`'s Cargo.toml) must also be in one.
  if (before.length > 0 && !before.some((f) => f.path === "Cargo.toml")) {
    return [
      {
        file: lesson.file,
        line: 1,
        label: "Project so far",
        ok: false,
        detail:
          "the earlier lessons' <Files> have no Cargo.toml. Show it in a <Files> block where it first changes (after cargo new).",
      },
    ];
  }
  if (before.length > 0) await writeProject(crate, before);
  let cwd = before.length > 0 ? crate : work;
  const env = commandEnv(targetDir);
  const results: ProjectResult[] = [];
  const state = new Map(before.map((f) => [f.path, f]));

  for (const item of lesson.items) {
    if (item.kind === "files") {
      applyFiles(state, item.files);
      const clash = pathClash([...state.keys()]);
      if (clash) {
        results.push({
          file: lesson.file,
          line: item.line,
          label: "Files",
          ok: false,
          detail: `the project ${clash}`,
        });
        return results;
      }
      await writeProject(crate, item.files);
      continue;
    }
    if (item.kind !== "terminal" || item.ignore) continue;
    const label = `Terminal \`${item.commands.join("; ")}\``;
    const runs: CommandRun[] = [];
    let problem: string | null = null;
    for (const [i, command] of item.commands.entries()) {
      const split = splitCommand(command);
      if ("error" in split) {
        problem = `\`${command}\`: ${split.error}`;
        break;
      }
      const words = split.words;
      const why = disallowed(words);
      if (why) {
        problem = `\`${command}\`: ${why}. Mark the Terminal ignore if CI shouldn't run it.`;
        break;
      }
      if (words[0] === "cd") {
        const next = resolve(cwd, words[1]);
        const rel = relative(work, next);
        if (rel.startsWith("..") || isAbsolute(rel) || !(await exists(next))) {
          problem = `\`${command}\`: no such folder in the project`;
          break;
        }
        cwd = next;
        continue;
      }
      const fetched = download(words);
      if (fetched) {
        const source = join(webRoot, fetched.source);
        if (!(await exists(source))) {
          problem = `\`${command}\`: ${fetched.source} is not in this checkout`;
          break;
        }
        await copyFile(source, join(cwd, fetched.name));
        runs.push({ command, code: 0, output: "", timedOut: false });
        continue;
      }
      const left = deadline - Date.now();
      if (left <= 0) {
        problem = `not run: the ${RUN_BUDGET_MS / 60_000}-minute budget for --local is used up`;
        break;
      }
      if (
        lockfile &&
        (await exists(join(crate, "Cargo.toml"))) &&
        !(await exists(join(crate, "Cargo.lock")))
      ) {
        await copyFile(lockfile, join(crate, "Cargo.lock"));
      }
      let result: Omit<CommandRun, "command">;
      try {
        result = await run(words, cwd, env, Math.min(COMMAND_TIMEOUT_MS, left));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        problem = `\`${command}\`: ${words[0]} is not installed here`;
        break;
      }
      runs.push({ command, ...result });
      const last = i === item.commands.length - 1;
      if (result.code !== 0 || result.signal || result.timedOut) {
        if (!last || result.timedOut || result.signal || result.tooLong) break;
      }
    }
    const verdict = problem
      ? { ok: false, detail: problem }
      : judgeTerminal(item, runs);
    results.push({
      file: lesson.file,
      line: item.line,
      label,
      ...verdict,
      output: normalizeOutput(runs.map((r) => r.output).join("\n")),
    });
  }
  return results;
}

export type ProjectReport = {
  results: ProjectResult[];
  problems: string[];
  /** The last lesson's `Cargo.lock`, for `--write`. */
  lock: string | null;
};

/**
 * Checks the local lessons of one course folder. `only` limits the run to
 * one lesson (its project is still built from the lessons before it).
 */
export async function checkProjects(
  lessonPaths: string[],
  {
    courseDir,
    base = process.cwd(),
    targetDir,
    only,
    run = runCommand,
    workRoot = join(tmpdir(), "check-rust-work"),
    budgetMs = RUN_BUDGET_MS,
  }: {
    courseDir: string;
    base?: string;
    targetDir: string;
    only?: string;
    run?: Runner;
    /** Each lesson builds in `<workRoot>/<course>/<lesson>`, emptied first. */
    workRoot?: string;
    budgetMs?: number;
  },
): Promise<ProjectReport> {
  const deadline = Date.now() + budgetMs;
  const problems: string[] = [];
  const lessons: ProjectLesson[] = [];
  /** Lessons that didn't parse: later projects would miss their files. */
  const unread: { file: string; stage: number; order: number }[] = [];
  for (const path of lessonPaths) {
    const file = relative(base, path);
    const source = await readFile(path, "utf8");
    const place = lessonPlace(source);
    if (!place) {
      problems.push(`${file}: frontmatter needs stage: and order:`);
      continue;
    }
    try {
      const { items } = parseLessonCode(source, file);
      lessons.push({
        ...place,
        file,
        slug: basename(path, ".mdx"),
        items,
        files: items.flatMap((i) => (i.kind === "files" ? [i.files] : [])),
      });
    } catch (error) {
      if (!place.optional) unread.push({ file, ...place });
      if (error instanceof LessonCodeError) problems.push(error.message);
      // MDX syntax errors (VFileMessage) carry the line and a reason.
      else if (error instanceof Error && "reason" in error) {
        const line = (error as { line?: number }).line;
        problems.push(`${file}: line ${line ?? "?"}: ${error.reason}`);
      } else throw error;
    }
  }
  lessons.sort((a, b) => a.stage - b.stage || a.order - b.order);
  if (only && !lessons.some((l) => l.slug === only)) {
    problems.push(`no lesson "${only}" in ${relative(base, courseDir) || "."}`);
  }

  const lockfile = (await exists(lockfilePath(courseDir)))
    ? lockfilePath(courseDir)
    : null;
  const results: ProjectResult[] = [];
  let lock: string | null = null;
  for (const lesson of lessons) {
    if (only && lesson.slug !== only) continue;
    if (!lesson.items.some((i) => i.kind === "terminal" && !i.ignore)) {
      continue;
    }
    const gap = unread.find(
      (u) =>
        u.stage < lesson.stage ||
        (u.stage === lesson.stage && u.order < lesson.order),
    );
    if (gap) {
      results.push({
        file: lesson.file,
        line: 1,
        label: "Project so far",
        ok: false,
        detail: `not run: it builds on ${gap.file}, which has problems (listed below)`,
      });
      continue;
    }
    const work = join(workRoot, basename(courseDir), lesson.slug);
    await rm(work, { recursive: true, force: true });
    await mkdir(work, { recursive: true });
    try {
      results.push(
        ...(await checkLesson(
          lesson,
          lessons,
          { targetDir, lockfile, run, deadline },
          work,
        )),
      );
      lock = await readFile(join(work, CRATE_DIR, "Cargo.lock"), "utf8").catch(
        () => lock,
      );
    } finally {
      await rm(work, { recursive: true, force: true });
    }
  }
  return { results, problems, lock };
}

/** Where `--local` keeps build output between runs (CI caches it). */
export const defaultTargetDir = () =>
  process.env.CHECK_RUST_TARGET_DIR ?? join(tmpdir(), "check-rust-target");

/** The course's committed lock, copied into every lesson's crate. */
export const lockfilePath = (courseDir: string) =>
  join(courseDir, "project", "Cargo.lock");
