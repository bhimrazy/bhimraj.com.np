import type { Root } from "mdast";
import { readLessonTree } from "./lesson-code";
import { FOLD_AT } from "./project";

type Element = ReturnType<typeof readLessonTree>["found"][number]["node"];

function setAttribute(node: Element, name: string, value: string) {
  node.attributes = node.attributes.filter(
    (a) => !(a.type === "mdxJsxAttribute" && a.name === name),
  );
  node.attributes.push({ type: "mdxJsxAttribute", name, value });
}

/**
 * Remark plugin for lessons: moves the raw code of `<Playground>`,
 * `<Exercise>` and `<Predict>` onto the element as string props (`code`,
 * `starter`, `tests`, `expected`, `solution`, `starterCompileFail`) so the
 * client editor and runner get it verbatim. Only the visible fence stays as a child, for Shiki to
 * render before the editor loads. `<Terminal>` gets `commands`,
 * `powershell` and `output` and loses its fences; `<Files>` keeps its
 * fences and gets `paths` and `lines`, and a file longer than `FOLD_AT`
 * lines gets `fold` in its fence meta so it renders folded. Throws on any
 * authoring problem.
 */
export function remarkLessonCode() {
  return (tree: Root, file?: { path?: string }) => {
    for (const { item, node } of readLessonTree(tree, file?.path).found) {
      if (item.kind === "playground" || item.kind === "predict") {
        setAttribute(node, "code", item.code);
      } else if (item.kind === "exercise") {
        setAttribute(node, "starter", item.starter);
        if (item.tests !== undefined) setAttribute(node, "tests", item.tests);
        if (item.expected !== undefined) {
          setAttribute(node, "expected", item.expected);
        }
        setAttribute(node, "solution", item.solution);
        if (item.starterCompileFail) {
          setAttribute(node, "starterCompileFail", item.starterCompileFail);
        }
        // Keep the starter fence (its meta says `starter`) and everything else.
        node.children = node.children.filter(
          (child) =>
            child.type !== "code" ||
            /(^|\s)starter(\s|$)/.test(child.meta ?? ""),
        );
      } else if (item.kind === "terminal") {
        setAttribute(node, "commands", item.commands.join("\n"));
        if (item.powershell)
          setAttribute(node, "powershell", item.powershell.join("\n"));
        if (item.output !== undefined)
          setAttribute(node, "output", item.output);
        node.children = node.children.filter((child) => child.type !== "code");
      } else if (item.kind === "files") {
        setAttribute(node, "paths", item.files.map((f) => f.path).join("\n"));
        const counts = item.files.map((f) => f.code.split("\n").length);
        setAttribute(node, "lines", counts.join("\n"));
        const fences = node.children.filter((child) => child.type === "code");
        fences.forEach((fence, i) => {
          if (counts[i] > FOLD_AT) fence.meta = `${fence.meta ?? ""} fold`;
        });
      }
    }
  };
}
