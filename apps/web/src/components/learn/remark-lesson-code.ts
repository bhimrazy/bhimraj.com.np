import type { Root } from "mdast";
import { readLessonTree } from "./lesson-code";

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
 * render before the editor loads. Throws on any authoring problem.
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
      }
    }
  };
}
