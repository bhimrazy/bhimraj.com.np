/**
 * Reads the Rust code and interactive items out of a lesson's MDX. The one
 * parser shared by `remarkLessonCode`, the collection's item manifest, the
 * id test and `scripts/check-rust.ts`.
 *
 * Authoring syntax: fences inside `<Playground>`, `<Exercise>` and
 * `<Predict>` carry a role in their meta (`rust starter`, `rust tests`,
 * `text expected`, `rust solution`); prose fences may be marked
 * `compile_fail=E0382` or `ignore`. Local lessons add `<Terminal>` (a ```sh
 * fence of commands, an optional ```powershell fence for Windows, then an
 * optional ```text output fence) and `<Files>`
 * (whole files, one fence each, with `title="path"`).
 */
import type { Code, Nodes, Root, RootContent } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { download, type ProjectFile, pathClash } from "./project";
import { testNames } from "./runner/harness";

type JsxElement = Extract<Nodes, { type: "mdxJsxFlowElement" }>;
type AnyJsxElement = Extract<
  Nodes,
  { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }
>;

type AiLevel = "no-ai" | "ask" | "use" | "review";
export type ItemKind = "exercise" | "quiz" | "predict" | "explain";

/** A ```rust fence outside the code components. */
type ProseBlock = {
  code: string;
  /** 1-based line of the fence in the MDX file. */
  line: number;
  /** `run`: compiles and exits 0. `compile_fail`: fails with `errorCode`. */
  mode: "run" | "compile_fail" | "ignore";
  errorCode?: string;
};

type PlaygroundItem = {
  kind: "playground";
  id?: string;
  line: number;
  /**
   * Error code the code is meant to fail with, e.g. `E0384`, or `panic`
   * for code that compiles and then panics.
   */
  expect?: string;
  /** Output differs between runs: checked, never recorded. */
  fresh?: boolean;
  code: string;
};

export type ExerciseItem = {
  kind: "exercise";
  id: string;
  line: number;
  ai?: AiLevel;
  check: "tests" | "stdout";
  starter: string;
  /** `#[test]` fns, present when `check="tests"`. */
  tests?: string;
  testNames?: string[];
  /** Expected stdout, present when `check="stdout"`. */
  expected?: string;
  solution: string;
  /** Error code the starter is meant to fail with, when it isn't meant to compile. */
  starterCompileFail?: string;
  /** Output differs between runs: checked, never recorded. */
  fresh?: boolean;
  /** `title` of each `<Hint>`, in order. */
  hints: string[];
};

type PredictItem = {
  kind: "predict";
  id: string;
  line: number;
  /** Same meaning as on `<Playground>`. */
  expect?: string;
  fresh?: boolean;
  code: string;
};

type SimpleItem = {
  kind: "quiz" | "explain";
  id: string;
  line: number;
};

/** `<Terminal>`: commands to run on the learner's machine, and what they print. */
export type TerminalItem = {
  kind: "terminal";
  line: number;
  /** One command per line, already checked by `splitCommand`. */
  commands: string[];
  /** The Windows PowerShell form of `commands`, where it differs: shown, never run. */
  powershell?: string[];
  output?: string;
  /** Error code the last command is meant to fail with. */
  expect?: string;
  /** Nonzero exit code the last command is meant to end with. */
  exit?: number;
  /** Shown, never run by the checker (installers, editor steps). */
  ignore?: boolean;
};

/** `<Files>`: whole files to create or replace, paths from the crate root. */
type FilesItem = {
  kind: "files";
  line: number;
  /** Rendered behind the "Show the solution" confirm. */
  solution?: boolean;
  files: ProjectFile[];
};

export type LessonItem =
  | PlaygroundItem
  | ExerciseItem
  | PredictItem
  | SimpleItem
  | TerminalItem
  | FilesItem;

export type LessonCode = { prose: ProseBlock[]; items: LessonItem[] };

/**
 * What a lesson adds to the project, in page order: each `<Files>` block's
 * files, and the file a checked Terminal downloads (`curl -L -o`). A
 * download lands next to `Cargo.toml`, where the lesson runs it.
 */
export function lessonFiles(items: LessonItem[]): ProjectFile[][] {
  return items.flatMap((item) => {
    if (item.kind === "files") return [item.files];
    if (item.kind !== "terminal" || item.ignore) return [];
    return item.commands.flatMap((command) => {
      const split = splitCommand(command);
      if (!("words" in split) || !download(split.words)) return [];
      const [, , , name, url] = split.words;
      return [[{ path: name, code: "", url }]];
    });
  });
}

export class LessonCodeError extends Error {
  constructor(
    readonly problems: string[],
    file?: string,
  ) {
    super(
      `${file ? `${file}: ` : ""}${problems.length} problem(s) in lesson code:\n${problems
        .map((p) => `  - ${p}`)
        .join("\n")}`,
    );
    this.name = "LessonCodeError";
  }
}

const CODE_COMPONENTS = new Set([
  "Playground",
  "Exercise",
  "Predict",
  "Terminal",
  "Files",
]);
const ID_COMPONENTS: Record<string, ItemKind> = {
  Exercise: "exercise",
  Quiz: "quiz",
  Predict: "predict",
  Explain: "explain",
};
const AI_LEVELS = new Set<string>(["no-ai", "ask", "use", "review"]);
const ERROR_CODE = /^E\d{4}$/;

const parser = unified().use(remarkParse).use(remarkMdx);

const lineOf = (node: Nodes) => node.position?.start.line ?? 0;

function attr(
  node: AnyJsxElement,
  name: string,
  problems: string[],
): string | undefined {
  for (const a of node.attributes) {
    if (a.type !== "mdxJsxAttribute" || a.name !== name) continue;
    if (typeof a.value === "string") return a.value;
    problems.push(
      `line ${lineOf(node)}: <${node.name} ${name}> must be a plain string, like ${name}="…".`,
    );
    return undefined;
  }
  return undefined;
}

/** A boolean prop: bare (`fresh`) or `fresh={true}` / `fresh={false}`. */
function flag(node: AnyJsxElement, name: string, problems: string[]): boolean {
  for (const a of node.attributes) {
    if (a.type !== "mdxJsxAttribute" || a.name !== name) continue;
    if (a.value === null || a.value === undefined) return true;
    if (typeof a.value !== "string" && /^(true|false)$/.test(a.value.value)) {
      return a.value.value === "true";
    }
    problems.push(
      `line ${lineOf(node)}: <${node.name} ${name}> is a flag: write ${name} on its own.`,
    );
    return false;
  }
  return false;
}

/**
 * Meta words a fence may carry, besides Shiki's `{1,3}` line highlights and
 * `title="…"`, which the code transformers read.
 */
function metaWords(meta: string | null | undefined): string[] {
  return (meta ?? "")
    .replace(/title="[^"]*"/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function readProse(node: Code, problems: string[]): ProseBlock | null {
  const line = lineOf(node);
  const words = metaWords(node.meta);
  const block: ProseBlock = { code: node.value, line, mode: "run" };
  for (const word of words) {
    const fail = /^compile_fail=(.*)$/.exec(word);
    if (fail && ERROR_CODE.test(fail[1]) && block.mode === "run") {
      block.mode = "compile_fail";
      block.errorCode = fail[1];
    } else if (word === "ignore" && block.mode === "run") {
      block.mode = "ignore";
    } else {
      problems.push(
        `line ${line}: unknown or repeated fence meta "${word}" (allowed: compile_fail=EXXXX, ignore).`,
      );
      return null;
    }
  }
  return block;
}

type Fence = { node: Code; role: string | null; rest: string[] };

/** Fences directly inside a component: role word first, then any others. */
const fencesOf = (node: JsxElement): Fence[] =>
  node.children.flatMap((child) => {
    if (child.type !== "code") return [];
    const [role = null, ...rest] = metaWords(child.meta);
    return [{ node: child, role, rest }];
  });

/**
 * `title` of each `<Hint>` in an element. Hints written on consecutive lines
 * parse as text elements inside a paragraph, so this looks below the top level.
 */
function hintTitles(node: Nodes, problems: string[]): string[] {
  if (!("children" in node)) return [];
  return (node.children as Nodes[]).flatMap((child) =>
    (child.type === "mdxJsxFlowElement" ||
      child.type === "mdxJsxTextElement") &&
    child.name === "Hint"
      ? [attr(child, "title", problems) ?? ""]
      : hintTitles(child, problems),
  );
}

/** The hint ladder: three named rungs (where to look, what to use, nearly the code). */
const HINT_COUNT = 3;

/** `<Playground>` and `<Predict>`: one plain rust fence, optional `expect`. */
function readRunnable(
  node: JsxElement,
  problems: string[],
  id: string | undefined,
): PlaygroundItem | PredictItem | null {
  const line = lineOf(node);
  const fences = fencesOf(node);
  const expect = attr(node, "expect", problems);
  if (expect !== undefined && expect !== "panic" && !ERROR_CODE.test(expect)) {
    problems.push(
      `line ${line}: <${node.name} expect="${expect}"> must be an error code like E0384, or "panic".`,
    );
  }
  if (fences.length !== 1 || fences[0].node.lang !== "rust" || fences[0].role) {
    problems.push(
      `line ${line}: <${node.name}> needs exactly one plain \`\`\`rust fence.`,
    );
    return null;
  }
  const code = fences[0].node.value;
  const extra = flag(node, "fresh", problems) ? { fresh: true } : {};
  return node.name === "Predict" && id
    ? { kind: "predict", id, line, expect, ...extra, code }
    : { kind: "playground", id, line, expect, ...extra, code };
}

const EXERCISE_ROLES: Record<string, string> = {
  starter: "rust",
  tests: "rust",
  expected: "text",
  solution: "rust",
};

function readExercise(
  node: JsxElement,
  problems: string[],
  id: string,
): ExerciseItem | null {
  const line = lineOf(node);
  const before = problems.length;
  const check = attr(node, "check", problems);
  if (check !== "tests" && check !== "stdout") {
    problems.push(
      `line ${line}: <Exercise id="${id}"> needs check="tests" or check="stdout".`,
    );
  }
  const ai = attr(node, "ai", problems);
  const fresh = flag(node, "fresh", problems);
  if (ai !== undefined && !AI_LEVELS.has(ai)) {
    problems.push(
      `line ${line}: <Exercise id="${id}"> ai="${ai}" must be one of ${[...AI_LEVELS].join(", ")}.`,
    );
  }

  const byRole = new Map<string, string>();
  let starterCompileFail: string | undefined;
  for (const { node: fence, role, rest } of fencesOf(node)) {
    const where = `line ${lineOf(fence)}: <Exercise id="${id}">`;
    // A starter meant not to compile says so: ```rust starter compile_fail=E0425
    const fail = /^compile_fail=(E\d{4})$/.exec(rest[0] ?? "");
    if (role === "starter" && rest.length === 1 && fail) {
      starterCompileFail = fail[1];
    } else if (rest.length > 0) {
      problems.push(
        `${where} fence takes one role word (a starter may add compile_fail=EXXXX), got "${[role, ...rest].join(" ")}".`,
      );
    }
    if (!role || !(role in EXERCISE_ROLES)) {
      problems.push(
        `${where} fence needs a role: starter, tests, expected or solution.`,
      );
    } else if (fence.lang !== EXERCISE_ROLES[role]) {
      problems.push(
        `${where} ${role} fence must be \`\`\`${EXERCISE_ROLES[role]} ${role}.`,
      );
    } else if (byRole.has(role)) {
      problems.push(`${where} has two ${role} fences.`);
    } else {
      byRole.set(role, fence.value);
    }
  }

  for (const role of ["starter", "solution"]) {
    if (!byRole.has(role)) {
      problems.push(
        `line ${line}: <Exercise id="${id}"> has no ${role} fence.`,
      );
    }
  }
  if (check === "tests" && !byRole.has("tests")) {
    problems.push(
      `line ${line}: <Exercise id="${id}" check="tests"> has no tests fence.`,
    );
  }
  if (check === "tests" && byRole.has("expected")) {
    problems.push(
      `line ${line}: <Exercise id="${id}" check="tests"> can't have an expected fence.`,
    );
  }
  if (check === "stdout" && !byRole.has("expected")) {
    problems.push(
      `line ${line}: <Exercise id="${id}" check="stdout"> has no expected fence.`,
    );
  }
  if (check === "stdout" && byRole.has("tests")) {
    problems.push(
      `line ${line}: <Exercise id="${id}" check="stdout"> can't have a tests fence.`,
    );
  }
  const tests = byRole.get("tests");
  if (tests !== undefined && testNames(tests).length === 0) {
    problems.push(
      `line ${line}: <Exercise id="${id}"> tests fence has no #[test] fn.`,
    );
  }
  const hints = hintTitles(node, problems);
  if (hints.some((title) => title === "")) {
    problems.push(
      `line ${line}: <Exercise id="${id}"> has a <Hint> with no title.`,
    );
  }
  if (hints.length !== HINT_COUNT) {
    problems.push(
      `line ${line}: <Exercise id="${id}"> needs ${HINT_COUNT} <Hint>s, found ${hints.length}.`,
    );
  }
  if (problems.length > before) return null;

  return {
    kind: "exercise",
    id,
    line,
    ai: ai as AiLevel | undefined,
    check: check as ExerciseItem["check"],
    starter: byRole.get("starter") as string,
    ...(starterCompileFail ? { starterCompileFail } : {}),
    ...(fresh ? { fresh } : {}),
    ...(tests !== undefined ? { tests, testNames: testNames(tests) } : {}),
    ...(byRole.has("expected") ? { expected: byRole.get("expected") } : {}),
    solution: byRole.get("solution") as string,
    hints,
  };
}

/** Characters a shell would treat specially, outside quotes. PowerShell splits on `,`. */
const SHELL_SPECIAL = /[|&;<>$`\\*?[\]{}()~#!,]/;
/** Inside double quotes, bash and PowerShell still expand these. */
const DOUBLE_QUOTE_SPECIAL = /[$`\\!]/;

/**
 * Splits one command line into words, honouring '…' and "…" quotes. Rejects
 * anything a shell would read differently from the plain words (pipes, `&&`,
 * `;`, redirects, variables, globs, `,`), so a command means the same in
 * bash, zsh and PowerShell and the checker can run it without a shell.
 *
 * One case this can't catch: Windows PowerShell 5.1 drops double quotes
 * nested inside an argument, so `python -c "…"` whose code needs a `"`
 * breaks there. Put such code in a `.py` file instead.
 */
export function splitCommand(
  line: string,
): { words: string[] } | { error: string } {
  const words: string[] = [];
  let word: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === " " || c === "\t") {
      if (word !== null) words.push(word);
      word = null;
    } else if (c === "'" || c === '"') {
      const end = line.indexOf(c, i + 1);
      if (end < 0) return { error: `unclosed ${c} quote` };
      const quoted = line.slice(i + 1, end);
      if (c === '"' && DOUBLE_QUOTE_SPECIAL.test(quoted)) {
        return {
          error: `"${DOUBLE_QUOTE_SPECIAL.exec(quoted)?.[0]}" inside double quotes; use single quotes`,
        };
      }
      word = (word ?? "") + quoted;
      i = end;
    } else if (SHELL_SPECIAL.test(c)) {
      return { error: `"${c}" outside quotes` };
    } else {
      word = (word ?? "") + c;
    }
  }
  if (word !== null) words.push(word);
  if (words.length === 0) return { error: "empty command" };
  return { words };
}

/** Commands of a `<Terminal>`: one per non-blank line. */
const commandLines = (code: string) =>
  code
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function readTerminal(
  node: JsxElement,
  problems: string[],
): TerminalItem | null {
  const line = lineOf(node);
  const before = problems.length;
  const expect = attr(node, "expect", problems);
  if (expect !== undefined && !ERROR_CODE.test(expect)) {
    problems.push(
      `line ${line}: <Terminal expect="${expect}"> must be an error code like E0277.`,
    );
  }
  const exitText = attr(node, "exit", problems);
  const exit = exitText === undefined ? undefined : Number(exitText);
  if (
    exit !== undefined &&
    !(Number.isInteger(exit) && exit > 0 && exit < 256)
  ) {
    problems.push(
      `line ${line}: <Terminal exit="${exitText}"> must be a nonzero exit code, like exit="101".`,
    );
  }
  const ignore = flag(node, "ignore", problems);

  let commands: string[] | undefined;
  let powershell: string[] | undefined;
  let output: string | undefined;
  for (const { node: fence, role, rest } of fencesOf(node)) {
    const where = `line ${lineOf(fence)}: <Terminal>`;
    if (fence.lang === "sh" && !role) {
      if (commands) problems.push(`${where} has two \`\`\`sh fences.`);
      commands = commandLines(fence.value);
    } else if (fence.lang === "powershell" && !role) {
      if (powershell)
        problems.push(`${where} has two \`\`\`powershell fences.`);
      powershell = commandLines(fence.value);
    } else if (fence.lang === "text" && role === "output" && !rest.length) {
      if (output !== undefined) {
        problems.push(`${where} has two \`\`\`text output fences.`);
      }
      output = fence.value;
      const lines = output.split("\n").filter((l) => l.trim());
      if (lines.length === 0) {
        problems.push(`${where} text output fence is empty; remove it.`);
      } else if (lines.every((l) => l.trim() === "[..]")) {
        problems.push(
          `${where} text output of only [..] matches anything; show a line the learner should see.`,
        );
      }
    } else {
      problems.push(
        `${where} fence must be \`\`\`sh (the commands), \`\`\`powershell (the same on Windows) or \`\`\`text output, got "${[fence.lang, role, ...rest].filter(Boolean).join(" ")}".`,
      );
    }
  }
  if (exit !== undefined && output === undefined && !expect) {
    problems.push(
      `line ${line}: <Terminal exit="${exitText}"> also needs expect="EXXXX" or a text output fence, so it fails for the reason the lesson gives.`,
    );
  }
  if (powershell && !powershell.length) {
    problems.push(`line ${line}: <Terminal> powershell fence is empty.`);
  }
  if (!commands?.length) {
    problems.push(
      `line ${line}: <Terminal> needs a \`\`\`sh fence with a command.`,
    );
  } else if (!ignore) {
    // Ignored commands are only shown, so they may use the shell (a glob, `source`).
    for (const command of commands) {
      const split = splitCommand(command);
      if ("error" in split) {
        problems.push(
          `line ${line}: <Terminal> command \`${command}\` can't run without a shell (${split.error}). Split it into plain commands, or mark the Terminal ignore.`,
        );
      }
    }
  }
  if (problems.length > before || !commands) return null;
  return {
    kind: "terminal",
    line,
    commands,
    ...(powershell ? { powershell } : {}),
    ...(output !== undefined ? { output } : {}),
    ...(expect ? { expect } : {}),
    ...(exit !== undefined ? { exit } : {}),
    ...(ignore ? { ignore } : {}),
  };
}

/** `title="src/lib.rs"` from a fence's meta. */
const titleOf = (meta: string | null | undefined) =>
  /\btitle="([^"]*)"/.exec(meta ?? "")?.[1];

/** A relative path with `/` separators that stays inside the project. */
const SAFE_PATH = /^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[\w.-]+(?:\/[\w.-]+)*$/;

function readFiles(node: JsxElement, problems: string[]): FilesItem | null {
  const line = lineOf(node);
  const before = problems.length;
  const solution = flag(node, "solution", problems);
  const files: ProjectFile[] = [];
  for (const child of node.children) {
    if (child.type !== "code") {
      problems.push(
        `line ${lineOf(child)}: <Files> holds only code fences; put prose before or after it.`,
      );
      continue;
    }
    const where = `line ${lineOf(child)}: <Files>`;
    const path = titleOf(child.meta);
    const extra = metaWords(child.meta);
    if (path === undefined) {
      problems.push(`${where} fence needs title="path/to/file".`);
    } else if (!SAFE_PATH.test(path)) {
      problems.push(
        `${where} path "${path}" must be relative to the project, with / and no "." or ".." parts.`,
      );
    } else if (path === "Cargo.lock") {
      problems.push(
        `${where} can't show Cargo.lock: cargo writes it, and the course pins one.`,
      );
    } else {
      const clash = pathClash([...files.map((f) => f.path), path]);
      if (clash) problems.push(`${where} ${clash}.`);
      else files.push({ path, code: child.value });
    }
    if (extra.length > 0) {
      problems.push(
        `${where} fence takes only title="…" and {line} highlights, got "${extra.join(" ")}".`,
      );
    }
  }
  if (files.length === 0 && problems.length === before) {
    problems.push(`line ${line}: <Files> needs at least one fence.`);
  }
  if (problems.length > before) return null;
  return { kind: "files", line, ...(solution ? { solution } : {}), files };
}

/** An item and the element it came from, for `remarkLessonCode`. */
export type FoundItem = { item: LessonItem; node: JsxElement };

/**
 * Walks a parsed lesson. Collects every problem before throwing, so an author
 * sees them all at once.
 */
export function readLessonTree(
  tree: Root,
  file?: string,
): LessonCode & { found: FoundItem[] } {
  const problems: string[] = [];
  const prose: ProseBlock[] = [];
  const found: FoundItem[] = [];
  const ids = new Map<string, number>();

  const visit = (node: Root | RootContent, inside: string | null) => {
    if (node.type === "code") {
      if (node.lang === "rs") {
        problems.push(
          `line ${lineOf(node)}: write \`\`\`rust, not \`\`\`rs, so the block is checked.`,
        );
      } else if (node.lang?.includes(",")) {
        problems.push(
          `line ${lineOf(node)}: fence language "${node.lang}" has a comma; write \`\`\`rust ignore, not \`\`\`rust,ignore.`,
        );
      } else if (node.lang === "rust") {
        const block = readProse(node, problems);
        if (block) prose.push(block);
      }
      return;
    }
    if (
      node.type === "mdxJsxTextElement" &&
      node.name &&
      (CODE_COMPONENTS.has(node.name) || node.name in ID_COMPONENTS)
    ) {
      // Inline, it would render inside a <p> and skip the id checks.
      problems.push(
        `line ${lineOf(node)}: put <${node.name}> on its own lines, with a blank line before and after.`,
      );
      return;
    }
    if (node.type === "mdxJsxFlowElement" && node.name) {
      const name = node.name;
      if (CODE_COMPONENTS.has(name) && inside) {
        problems.push(
          `line ${lineOf(node)}: <${name}> can't be inside <${inside}>.`,
        );
        return;
      }
      const kind = ID_COMPONENTS[name];
      const id = attr(node, "id", problems);
      if (id !== undefined) {
        const seen = ids.get(id);
        if (seen !== undefined) {
          problems.push(
            `line ${lineOf(node)}: id "${id}" is already used on line ${seen}.`,
          );
        } else {
          ids.set(id, lineOf(node));
        }
      }
      if (kind && !id) {
        problems.push(`line ${lineOf(node)}: <${name}> needs an id.`);
      }

      let item: LessonItem | null = null;
      if (name === "Playground" || (name === "Predict" && id))
        item = readRunnable(node, problems, id);
      else if (name === "Exercise" && id)
        item = readExercise(node, problems, id);
      else if ((kind === "quiz" || kind === "explain") && id)
        item = { kind, id, line: lineOf(node) };
      else if (name === "Terminal") item = readTerminal(node, problems);
      else if (name === "Files") item = readFiles(node, problems);
      if (name === "Hints") {
        const titles = hintTitles(node, problems);
        if (titles.length === 0 || titles.some((t) => t === "")) {
          problems.push(
            `line ${lineOf(node)}: <Hints> holds <Hint title="…"> elements, each with a title.`,
          );
        }
      }
      if (item) found.push({ item, node });

      // Code components own their direct fences; nested ones (e.g. in a
      // <Hint>) are prose and are checked as such.
      const owner = CODE_COMPONENTS.has(name) ? name : inside;
      for (const child of node.children) {
        if (CODE_COMPONENTS.has(name) && child.type === "code") continue;
        visit(child, owner);
      }
      return;
    }
    if ("children" in node) {
      for (const child of node.children as RootContent[]) visit(child, inside);
    }
  };
  visit(tree, null);

  if (problems.length > 0) throw new LessonCodeError(problems, file);
  return { prose, items: found.map((f) => f.item), found };
}

/** Parses a lesson's MDX source (frontmatter already stripped or not). */
export function parseLessonCode(source: string, file?: string): LessonCode {
  const tree = parser.parse(stripFrontmatter(source));
  const { prose, items } = readLessonTree(tree, file);
  return { prose, items };
}

/**
 * Blanks the frontmatter but keeps its lines, so reported line numbers match
 * the file. remark-parse without remark-frontmatter would read it as text.
 */
function stripFrontmatter(source: string) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(source);
  return m ? m[0].replace(/[^\n]/g, "") + source.slice(m[0].length) : source;
}

/** Items that store progress, for the collection's `items` field. */
export function itemManifest(
  items: LessonItem[],
): { id: string; kind: ItemKind }[] {
  return items.flatMap((item) =>
    item.kind === "playground" ||
    item.kind === "terminal" ||
    item.kind === "files"
      ? []
      : [{ id: item.id, kind: item.kind }],
  );
}
