/**
 * The local half of `check-rust.ts` (`--local`): builds each local lesson's
 * project from the `<Files>` blocks and runs its `<Terminal>` commands, as a
 * learner would on their own machine.
 *
 * For each lesson with a Terminal, in course order:
 *   1. A fresh folder, at the same path on every run so cargo's build cache
 *      stays one entry per lesson. If earlier lessons built a project, it is written
 *      to its folder (`PROJECTS`: `bpe/` for Rust) and commands start there;
 *      otherwise they start in the empty folder, so `cargo new bpe` works.
 *   2. The course's committed locks in `project/` (`Cargo.lock`, and
 *      `bpe-py/Cargo.lock` for a crate inside it) are copied in once their
 *      crate exists, so every lesson builds with the same crate versions.
 *      cargo drops the entries a lesson doesn't use.
 *   3. The lesson's blocks in page order: Files are written; each Terminal
 *      (unless `ignore`) runs its commands without a shell, stdout and stderr
 *      into one file so their order is kept, then is judged.
 *
 * Python: `python -m venv <name>` makes the course's one environment,
 * outside the lesson folders, so a later lesson keeps what an earlier one
 * installed (7.3 starts with 7.2's build). Once it exists, commands run
 * with it first on PATH and VIRTUAL_ENV set, as activating it would, so
 * `source <name>/bin/activate` does nothing here. `pip install` takes only
 * `name==version`. With CHECK_RUST_WHEELS set (CI, from a hashed
 * requirements file), pip installs only from that folder; without it, as
 * on a local run, pip fetches the pinned version from PyPI with no hash
 * check.
 *
 * A course whose project is plain Python runs it with `uv run <file>.py`, so
 * uv must be installed to check that course.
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
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import {
  basename,
  delimiter,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import {
  LessonCodeError,
  type LessonItem,
  lessonFiles,
  parseLessonCode,
  splitCommand,
  type TerminalItem,
} from "../src/components/learn/lesson-code";
import {
  applyFiles,
  type CourseProject,
  courseProject,
  DOWNLOADS,
  download,
  type LessonFiles,
  PROJECTS,
  type ProjectFile,
  pathClash,
  projectBefore,
} from "../src/components/learn/project";
import { parseStderr } from "../src/components/learn/runner/output";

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
  maturin: ["develop", "build", "--version"],
  pip: ["install"],
  python: ["-m", "-c", "--version"],
  python3: ["-m", "-c", "--version"],
};

/** `python compare.py` or `uv run compare.py`: a script in the folder the command runs in. */
const SCRIPT = /^[\w.-]+\.py$/;

/** A new folder's name: relative, one level, not hidden. */
const FOLDER = /^[A-Za-z0-9][\w.-]*$/;

/** `maturin==1.16.0`: no options, URLs, files or ranges. */
const PIN = /^[A-Za-z0-9][\w.-]*==[\w.+!-]+$/;

/** `source .venv/bin/activate`: activation, which the checker already does. */
export const activates = (words: string[]) =>
  words.length === 2 &&
  words[0] === "source" &&
  /^(?!-|\.\.?\/)[\w.-]+\/bin\/activate$/.test(words[1]);

/** `python -m venv <name>` (one relative name), which the checker redirects. */
export const makesVenv = (words: string[]) =>
  words.length === 4 &&
  words[0].startsWith("python") &&
  words[1] === "-m" &&
  words[2] === "venv" &&
  /^(?!-|\.\.?$)[\w.-]+$/.test(words[3]);

/** apps/web, where `DOWNLOADS` paths start. */
const WEB_ROOT = fileURLToPath(new URL("../", import.meta.url));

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
  if (program === "source") {
    return activates(words)
      ? null
      : "source may only activate the venv, as source <name>/bin/activate";
  }
  if (program === "pip" && first === "install") {
    return rest.length > 0 && rest.every((w) => PIN.test(w))
      ? null
      : "pip install takes only name==version";
  }
  if (program.startsWith("python") && first === "-m") {
    return makesVenv(words) ? null : "python -m may run only venv <name>";
  }
  if (program === "mkdir") {
    return words.length === 2 && FOLDER.test(first)
      ? null
      : "mkdir may only make one folder, as mkdir <name>";
  }
  if (program === "uv") {
    return first === "run" && SCRIPT.test(rest[0] ?? "")
      ? null
      : "uv may only run a script in the folder, as uv run <name>.py";
  }
  const allowed = ALLOWED[program];
  if (!allowed) {
    return `${program} is not one of ${["cd", "curl", "mkdir", "source", "uv", ...Object.keys(ALLOWED)].join(", ")}`;
  }
  const script = program.startsWith("python") && SCRIPT.test(first);
  if (!allowed.includes(first) && !script) {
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
  const wheels = process.env.CHECK_RUST_WHEELS;
  return Object.assign(env, {
    // Shared, so dependencies build once for the whole course.
    CARGO_TARGET_DIR: targetDir,
    CARGO_TERM_COLOR: "never",
    // One test at a time: libtest then prints tests in name order.
    RUST_TEST_THREADS: "1",
    PIP_DISABLE_PIP_VERSION_CHECK: "1",
    ...(wheels ? { PIP_NO_INDEX: "1", PIP_FIND_LINKS: wheels } : {}),
  });
}

/** `env` with the venv at `venv` active, once it exists. */
async function withVenv(
  env: NodeJS.ProcessEnv,
  venv: string,
): Promise<NodeJS.ProcessEnv> {
  const bin = join(venv, process.platform === "win32" ? "Scripts" : "bin");
  if (!(await exists(bin))) return env;
  return { ...env, PATH: `${bin}${delimiter}${env.PATH}`, VIRTUAL_ENV: venv };
}

/** Every `Cargo.lock` under `dir`, as paths relative to it; none in dot folders. */
export async function locksIn(dir: string): Promise<string[]> {
  const all = await readdir(dir, { recursive: true }).catch(() => []);
  return all
    .filter((p) => basename(p) === "Cargo.lock")
    .filter((p) => !p.split(sep).some((part) => part.startsWith(".")))
    .sort();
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

async function writeProject(
  crate: string,
  files: ProjectFile[],
  webRoot: string,
) {
  for (const file of files) {
    const path = join(crate, file.path);
    await mkdir(dirname(path), { recursive: true });
    if (file.url) {
      await copyFile(join(webRoot, DOWNLOADS[file.url]), path);
      continue;
    }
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
  /** The project's folder and marker file; the Rust course's unless given. */
  project?: CourseProject;
  /** Where `DOWNLOADS` paths start; apps/web unless a test says otherwise. */
  webRoot?: string;
  /** The course's `project/` folder of committed locks. */
  lockDir: string | null;
  /** The course's one Python venv, shared by its lessons. */
  venv: string;
  run: Runner;
  /** `Date.now()` after which no command starts. */
  deadline: number;
};

/** Runs one lesson's Terminals in the empty folder `work`; one result per Terminal. */
export async function checkLesson(
  lesson: ProjectLesson,
  lessons: LessonFiles[],
  {
    targetDir,
    lockDir,
    venv,
    run,
    deadline,
    project = PROJECTS.rust,
    webRoot = WEB_ROOT,
  }: LessonOptions,
  work: string,
): Promise<ProjectResult[]> {
  const crate = join(work, project.folder);
  const before = projectBefore(lessons, lesson.slug);
  // The page's "Project so far" is built from Files blocks alone, so a file
  // only a command made (`cargo new`'s Cargo.toml) must also be in one.
  if (before.length > 0 && !before.some((f) => f.path === project.marker)) {
    return [
      {
        file: lesson.file,
        line: 1,
        label: "Project so far",
        ok: false,
        detail: `the earlier lessons' <Files> have no ${project.marker}. Show it in a <Files> block where it first changes${project.marker === "Cargo.toml" ? " (after cargo new)" : ""}.`,
      },
    ];
  }
  if (before.length > 0) await writeProject(crate, before, webRoot);
  let cwd = before.length > 0 ? crate : work;
  const env = commandEnv(targetDir);
  const locks = lockDir ? await locksIn(lockDir) : [];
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
      await writeProject(crate, item.files, webRoot);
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
      let words = split.words;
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
      if (activates(words)) {
        runs.push({ command, code: 0, output: "", timedOut: false });
        continue;
      }
      const fetched = download(words);
      if (fetched && cwd !== crate) {
        // lessonFiles puts a download at the project's top for later lessons.
        problem = `\`${command}\`: run it in the project folder (next to ${project.marker})`;
        break;
      }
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
      for (const lock of locks) {
        const to = join(crate, lock);
        if (
          lockDir &&
          (await exists(join(dirname(to), "Cargo.toml"))) &&
          !(await exists(to))
        ) {
          await copyFile(join(lockDir, lock), to);
        }
      }
      if (makesVenv(words)) words = [...words.slice(0, 3), venv];
      let result: Omit<CommandRun, "command">;
      try {
        result = await run(
          words,
          cwd,
          await withVenv(env, venv),
          Math.min(COMMAND_TIMEOUT_MS, left),
        );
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
  /** The last lesson's locks by path in `bpe/` (`Cargo.lock`, `bpe-py/Cargo.lock`), for `--write`. */
  locks: Record<string, string>;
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
        files: lessonFiles(items),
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

  const lockDir = (await exists(projectDir(courseDir)))
    ? projectDir(courseDir)
    : null;
  const venv = join(workRoot, basename(courseDir), ".venv");
  await rm(venv, { recursive: true, force: true });
  // With --only, a lesson after the one that makes the venv would run
  // against no venv, or a stale one from another run.
  const maker = lessons.find((l) =>
    l.items.some(
      (i) =>
        i.kind === "terminal" &&
        !i.ignore &&
        i.commands.some((c) => {
          const split = splitCommand(c);
          return "words" in split && makesVenv(split.words);
        }),
    ),
  );
  const project = courseProject(basename(courseDir));
  const results: ProjectResult[] = [];
  let locks: Record<string, string> = {};
  for (const lesson of lessons) {
    if (only && lesson.slug !== only) continue;
    if (
      only &&
      maker &&
      maker !== lesson &&
      lessons.indexOf(maker) < lessons.indexOf(lesson)
    ) {
      results.push({
        file: lesson.file,
        line: 1,
        label: "Project so far",
        ok: false,
        detail: `not run with --only: it uses the Python environment ${maker.file} makes. Run without --only.`,
      });
      continue;
    }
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
          { targetDir, project, lockDir, venv, run, deadline },
          work,
        )),
      );
      const crate = join(work, project.folder);
      const found = await locksIn(crate);
      if (found.length > 0) {
        locks = {};
        for (const lock of found) {
          locks[lock] = await readFile(join(crate, lock), "utf8");
        }
      }
    } finally {
      await rm(work, { recursive: true, force: true });
    }
  }
  return { results, problems, locks };
}

/** Where `--local` keeps build output between runs (CI caches it). */
export const defaultTargetDir = () =>
  process.env.CHECK_RUST_TARGET_DIR ?? join(tmpdir(), "check-rust-target");

/** The course's committed locks, at their paths in `bpe/`. */
export const projectDir = (courseDir: string) => join(courseDir, "project");
