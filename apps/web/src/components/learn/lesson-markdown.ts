/**
 * A lesson as plain Markdown, for "Copy as Markdown" and pasting into an AI
 * chat. Prose is copied from the source as written; lesson components become
 * plain text. Nothing that gives an answer away goes in: hidden tests,
 * solutions (`<Files solution>` too), the last hint, quiz answers, Predict
 * explanations and model answers.
 */
import type { Code, Nodes, RootContent } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { siteConfig } from "@/config/site";
import { figureMarkdown } from "./figures/markdown";
import { isLab, LABS } from "./llm-server/labs";
import { testNames } from "./runner/harness";

type JsxElement = Extract<
  Nodes,
  { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }
>;

const parser = unified().use(remarkParse).use(remarkMdx);

const isJsx = (node: Nodes): node is JsxElement =>
  node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";

const hasJsx = (node: Nodes): boolean =>
  isJsx(node) ||
  ("children" in node && (node.children as Nodes[]).some(hasJsx));

type Estree = { type: string; [key: string]: unknown };

/** A literal, or an array of literals, from an attribute like `choices={[…]}`. */
function evaluate(node: Estree | undefined): unknown {
  if (node?.type === "Literal") return node.value;
  if (node?.type === "TemplateLiteral") {
    const quasis = node.quasis as { value: { cooked: string } }[];
    return quasis.length === 1 ? quasis[0].value.cooked : undefined;
  }
  if (node?.type === "ArrayExpression") {
    return (node.elements as Estree[]).map(evaluate);
  }
  return undefined;
}

function attr(node: JsxElement, name: string): unknown {
  for (const a of node.attributes) {
    if (a.type !== "mdxJsxAttribute" || a.name !== name) continue;
    if (a.value === null || a.value === undefined) return true;
    if (typeof a.value === "string") return a.value;
    const program = a.value.data?.estree as
      { body: { expression?: Estree }[] } | undefined;
    return evaluate(program?.body[0]?.expression);
  }
  return undefined;
}

const origin = siteConfig.url.replace(/\/$/, "");

/** Pasted into a chat, a link like `](/learn/…)` goes nowhere; add the site. */
const absoluteLinks = (markdown: string) =>
  markdown.replace(/\]\(\/(?!\/)/g, `](${origin}/`);

const text = (value: unknown) => (typeof value === "string" ? value : "");

const fence = (lang: string, code: string) => `\`\`\`${lang}\n${code}\n\`\`\``;

const roleOf = (node: Code) => (node.meta ?? "").trim().split(/\s+/)[0];

function question(node: JsxElement, label: string, extra = ""): string {
  const choices = attr(node, "choices");
  const list = Array.isArray(choices)
    ? choices.map((c) => `- ${text(c)}`).join("\n")
    : "";
  return [`**${label}:** ${text(attr(node, "question"))}`, extra, list]
    .filter(Boolean)
    .join("\n\n");
}

function hint(node: JsxElement, source: string, n?: number): string {
  const title = text(attr(node, "title"));
  const heading = n ? `**Hint ${n}: ${title}**` : `**Hint: ${title}**`;
  return [heading, renderAll(node.children as Nodes[], source)]
    .filter(Boolean)
    .join("\n\n");
}

/** Hints may sit in a paragraph when written on consecutive lines. */
function hintsIn(nodes: Nodes[]): JsxElement[] {
  return nodes.flatMap((node) =>
    isJsx(node) && node.name === "Hint"
      ? [node]
      : "children" in node
        ? hintsIn(node.children as Nodes[])
        : [],
  );
}

function exercise(node: JsxElement, source: string): string {
  const children = node.children as Nodes[];
  const parts = ["**Exercise**"];
  for (const child of children) {
    if (child.type === "code") {
      const role = roleOf(child);
      if (role === "starter") parts.push(fence("rust", child.value));
      if (role === "expected") {
        parts.push(`Expected output:\n\n${fence("text", child.value)}`);
      }
      if (role === "tests") {
        const names = testNames(child.value).map(
          (name) => `- ${name.replace(/_+/g, " ").trim()}`,
        );
        parts.push(`What Check looks for:\n\n${names.join("\n")}`);
      }
    } else if (!hintsIn([child]).length) {
      parts.push(render(child, source));
    }
  }
  // Hint 3 is nearly the code, so it stays on the page.
  hintsIn(children)
    .slice(0, 2)
    .forEach((h, i) => {
      parts.push(hint(h, source, i + 1));
    });
  return parts.filter(Boolean).join("\n\n");
}

/** Commands, then the expected output with `[..]` as the page shows it. */
function terminal(node: JsxElement, source: string): string {
  const children = node.children as Nodes[];
  const code = text(attr(node, "expect"));
  const run =
    attr(node, "exit") !== undefined || code
      ? `Run (it fails on purpose${code ? `, with ${code}` : ""}):`
      : "Run:";
  const parts: string[] = [];
  for (const child of children) {
    if (child.type !== "code") continue;
    if (child.lang === "sh")
      parts.push(`${run}\n\n${fence("sh", child.value)}`);
    else if (child.lang === "powershell")
      parts.push(
        `On Windows (PowerShell):\n\n${fence("powershell", child.value)}`,
      );
    else if (roleOf(child) === "output") {
      parts.push(
        `You should see${attr(node, "fresh") ? " something like this" : ""}:\n\n${fence("text", child.value.replaceAll("[..]", "…"))}`,
      );
    }
  }
  const help = renderAll(
    children.filter((c) => c.type !== "code"),
    source,
  );
  if (help) parts.push(`If you see something else:\n\n${help}`);
  return parts.join("\n\n");
}

/** Each file under its path; a solution stays on the page. */
function files(node: JsxElement): string {
  if (attr(node, "solution") === true) return "";
  return (node.children as Nodes[])
    .filter((c): c is Code => c.type === "code")
    .map((c) => {
      const path = /\btitle="([^"]*)"/.exec(c.meta ?? "")?.[1] ?? "";
      return `File \`${path}\`:\n\n${fence(c.lang ?? "", c.value)}`;
    })
    .join("\n\n");
}

function figure(node: JsxElement): string | undefined {
  return node.name
    ? figureMarkdown(node.name, (n) => attr(node, n))
    : undefined;
}

function component(node: JsxElement, source: string): string {
  const children = node.children as Nodes[];
  switch (node.name) {
    case "Exercise":
      return exercise(node, source);
    case "Hint":
      return hint(node, source);
    case "Quiz":
      return question(node, "Question");
    case "Predict": {
      const code = children.find((c): c is Code => c.type === "code");
      return question(
        node,
        "Predict",
        code ? fence(code.lang ?? "", code.value) : "",
      );
    }
    case "summary":
      return `**${renderAll(children, source)}**`;
    case "Explain":
      return `**Explain:** ${text(attr(node, "prompt"))}`;
    case "Hints":
      // As in an exercise: from the third on, hints come close to the answer.
      return hintsIn(children)
        .slice(0, 2)
        .map((h, i) => hint(h, source, i + 1))
        .join("\n\n");
    case "Terminal":
      return terminal(node, source);
    case "Files":
      return files(node);
    case "Warmup":
      return ["**Warm-up**", renderAll(children, source)].join("\n\n");
    default:
      if (node.name && isLab(node.name)) {
        const { title, task } = LABS[node.name];
        return `**Lab: ${title}** (on the page). ${task}`;
      }
      // Lesson figures get a text form; Playground, Compare, Figure and the
      // like keep what they wrap.
      return figure(node) ?? renderAll(children, source);
  }
}

function render(node: Nodes, source: string): string {
  if (node.type === "mdxjsEsm" || node.type === "mdxFlowExpression") return "";
  if (node.type === "code") return fence(node.lang ?? "", node.value);
  if (isJsx(node)) return component(node, source);
  if (!hasJsx(node)) {
    const { start, end } = node.position ?? {};
    return start?.offset !== undefined && end?.offset !== undefined
      ? absoluteLinks(source.slice(start.offset, end.offset))
      : "";
  }
  // A paragraph or list holding a component: lose its markup, keep the words.
  const inline = node.type === "paragraph";
  return ((node as { children: Nodes[] }).children ?? [])
    .map((child) => render(child, source))
    .join(inline ? "" : "\n\n");
}

function renderAll(nodes: Nodes[], source: string): string {
  return nodes
    .map((node) => render(node, source).trim())
    .filter(Boolean)
    .join("\n\n");
}

/** `content` is the lesson body, without frontmatter. */
export function lessonMarkdown(
  content: string,
  meta: { title: string; summary: string },
): string {
  const tree = parser.parse(content);
  const body = renderAll(tree.children as RootContent[], content);
  return `# ${meta.title}\n\n${meta.summary}\n\n${body}\n`.replace(
    /\n{3,}/g,
    "\n\n",
  );
}
