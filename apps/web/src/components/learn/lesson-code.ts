/**
 * Reads the Rust code and interactive items out of a lesson's MDX. The one
 * parser shared by `remarkLessonCode`, the collection's item manifest, the
 * id test and `scripts/check-rust.ts`.
 *
 * Authoring syntax: fences inside `<Playground>`, `<Exercise>` and
 * `<Predict>` carry a role in their meta (`rust starter`, `rust tests`,
 * `text expected`, `rust solution`); prose fences may be marked
 * `compile_fail=E0382` or `ignore`.
 */
import type { Code, Nodes, Root, RootContent } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { testNames } from "./runner/harness";

type JsxElement = Extract<Nodes, { type: "mdxJsxFlowElement" }>;
type AnyJsxElement = Extract<
  Nodes,
  { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }
>;

export type AiLevel = "no-ai" | "ask" | "use" | "review";
export type ItemKind = "exercise" | "quiz" | "predict" | "explain";

/** A ```rust fence outside the code components. */
export type ProseBlock = {
  code: string;
  /** 1-based line of the fence in the MDX file. */
  line: number;
  /** `run`: compiles and exits 0. `compile_fail`: fails with `errorCode`. */
  mode: "run" | "compile_fail" | "ignore";
  errorCode?: string;
};

export type PlaygroundItem = {
  kind: "playground";
  id?: string;
  line: number;
  /** Error code the code is meant to fail with, e.g. `E0384`. */
  expect?: string;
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
  /** `title` of each `<Hint>`, in order. */
  hints: string[];
};

export type PredictItem = {
  kind: "predict";
  id: string;
  line: number;
  code: string;
};

export type SimpleItem = {
  kind: "quiz" | "explain";
  id: string;
  line: number;
};

export type LessonItem =
  | PlaygroundItem
  | ExerciseItem
  | PredictItem
  | SimpleItem;

export type LessonCode = { prose: ProseBlock[]; items: LessonItem[] };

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

const CODE_COMPONENTS = new Set(["Playground", "Exercise", "Predict"]);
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

type Fence = { node: Code; role: string | null };

/** Fences directly inside a component, with their role word. */
function fencesOf(node: JsxElement, problems: string[]): Fence[] {
  const fences: Fence[] = [];
  for (const child of node.children) {
    if (child.type !== "code") continue;
    const words = metaWords(child.meta);
    if (words.length > 1) {
      problems.push(
        `line ${lineOf(child)}: a fence in <${node.name}> takes one role word, got "${words.join(" ")}".`,
      );
    }
    fences.push({ node: child, role: words[0] ?? null });
  }
  return fences;
}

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

function readPlayground(
  node: JsxElement,
  problems: string[],
): PlaygroundItem | null {
  const line = lineOf(node);
  const fences = fencesOf(node, problems);
  const expect = attr(node, "expect", problems);
  if (expect !== undefined && !ERROR_CODE.test(expect)) {
    problems.push(
      `line ${line}: <Playground expect="${expect}"> must be an error code like E0384.`,
    );
  }
  if (fences.length !== 1 || fences[0].node.lang !== "rust" || fences[0].role) {
    problems.push(
      `line ${line}: <Playground> needs exactly one plain \`\`\`rust fence.`,
    );
    return null;
  }
  return {
    kind: "playground",
    id: attr(node, "id", problems),
    line,
    expect,
    code: fences[0].node.value,
  };
}

function readPredict(node: JsxElement, problems: string[], id: string) {
  const line = lineOf(node);
  const fences = fencesOf(node, problems);
  if (fences.length !== 1 || fences[0].node.lang !== "rust" || fences[0].role) {
    problems.push(
      `line ${line}: <Predict> needs exactly one plain \`\`\`rust fence.`,
    );
    return null;
  }
  return { kind: "predict", id, line, code: fences[0].node.value } as const;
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
  if (ai !== undefined && !AI_LEVELS.has(ai)) {
    problems.push(
      `line ${line}: <Exercise id="${id}"> ai="${ai}" must be one of ${[...AI_LEVELS].join(", ")}.`,
    );
  }

  const byRole = new Map<string, string>();
  for (const { node: fence, role } of fencesOf(node, problems)) {
    const where = `line ${lineOf(fence)}: <Exercise id="${id}">`;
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
  if (problems.length > before) return null;

  return {
    kind: "exercise",
    id,
    line,
    ai: ai as AiLevel | undefined,
    check: check as ExerciseItem["check"],
    starter: byRole.get("starter") as string,
    ...(tests !== undefined ? { tests, testNames: testNames(tests) } : {}),
    ...(byRole.has("expected") ? { expected: byRole.get("expected") } : {}),
    solution: byRole.get("solution") as string,
    hints: hintTitles(node, problems),
  };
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
      if (node.lang?.includes(",")) {
        problems.push(
          `line ${lineOf(node)}: fence language "${node.lang}" has a comma; write \`\`\`rust ignore, not \`\`\`rust,ignore.`,
        );
      } else if (node.lang === "rust") {
        const block = readProse(node, problems);
        if (block) prose.push(block);
      }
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
      if (name === "Playground") item = readPlayground(node, problems);
      else if (name === "Exercise" && id)
        item = readExercise(node, problems, id);
      else if (name === "Predict" && id) item = readPredict(node, problems, id);
      else if ((kind === "quiz" || kind === "explain") && id)
        item = { kind, id, line: lineOf(node) };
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
    item.kind === "playground" ? [] : [{ id: item.id, kind: item.kind }],
  );
}
