import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { AiMode } from "./catalog";
import { CodeBlock } from "./code-block";
import { dedentCode, hangingIndent } from "./editor/hanging-indent";
import type { HintContent } from "./exercise-help";
import { HintSteps } from "./hint-steps";
import { recordedOutput } from "./recorded-outputs";
import { assembleTestProgram, testNames } from "./runner/harness";

/**
 * Lesson MDX components for runnable code. `remarkLessonCode` has moved the
 * raw code onto props; the one fence left as a child is Shiki's rendering of
 * the starter, shown until the editor loads.
 */

type Props = { children?: ReactNode };
type Element = ReactElement<{ className?: string; children?: ReactNode }>;

/** Shiki's `<code>` inside the fence's `<pre class="shiki">`. */
export function shikiCode(children: ReactNode): ReactNode {
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue;
    const el = child as Element;
    if (el.props.className?.includes("shiki")) return el.props.children;
    const inner = shikiCode(el.props.children);
    if (inner) return inner;
  }
  return null;
}

/** A `<Hint>` passed through MDX, possibly wrapped in a paragraph. */
function hintsIn(children: ReactNode): HintContent[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement(child)) return [];
    const el = child as ReactElement<{ title?: string; children?: ReactNode }>;
    if (el.type === Hint) {
      return [
        { title: el.props.title ?? "", content: dedentCode(el.props.children) },
      ];
    }
    return hintsIn(el.props.children);
  });
}

/** Plain text in Shiki's line structure, for code that wasn't rendered by Shiki. */
export function plainCode(code: string): ReactNode {
  const lines = code.replace(/\n$/, "").split("\n");
  return (
    <code>
      {lines.map((line, i) => (
        // eslint-disable-next-line react/no-array-index-key -- lines are positional.
        <span key={i}>
          <span className="line" data-line={i + 1}>
            {line}
          </span>
          {i < lines.length - 1 ? "\n" : ""}
        </span>
      ))}
    </code>
  );
}

export function Playground({
  id,
  code,
  expect,
  fresh,
  children,
}: Props & {
  id?: string;
  code: string;
  expect?: string;
  /** Output differs between runs (HashMap order): never show a recorded one. */
  fresh?: boolean;
}) {
  const run = fresh ? undefined : recordedOutput(code);
  return (
    <CodeBlock
      kind="playground"
      id={id}
      code={code}
      staticCode={hangingIndent(shikiCode(children) ?? plainCode(code))}
      expect={expect}
      fresh={fresh}
      recorded={run ? { run } : undefined}
    />
  );
}

export function Exercise({
  id,
  ai,
  check,
  starter,
  tests,
  expected,
  solution,
  starterCompileFail,
  fresh,
  children,
}: Props & {
  id: string;
  /** The error a starter that isn't meant to compile fails with. */
  starterCompileFail?: string;
  ai?: AiMode;
  check: "tests" | "stdout";
  starter: string;
  tests?: string;
  expected?: string;
  solution: string;
  fresh?: boolean;
}) {
  // The checker records the starter as Check sends it.
  const checkProgram =
    check === "tests" && tests !== undefined
      ? assembleTestProgram(starter, tests)
      : starter;
  const recorded = fresh
    ? undefined
    : {
        run: check === "stdout" ? recordedOutput(starter) : undefined,
        check: recordedOutput(checkProgram),
      };
  return (
    <CodeBlock
      kind="exercise"
      id={id}
      code={starter}
      staticCode={hangingIndent(shikiCode(children) ?? plainCode(starter))}
      expect={starterCompileFail}
      fresh={fresh}
      recorded={recorded}
      ai={ai}
      check={check}
      tests={tests}
      testNames={tests ? testNames(tests) : undefined}
      expected={expected}
      solution={solution}
      hints={hintsIn(children)}
    />
  );
}

/**
 * `<Hints>`: `<Hint>`s outside an exercise, opened one at a time like an
 * exercise's ladder.
 */
export function Hints({ children }: Props) {
  return <HintSteps hints={hintsIn(children)} />;
}

/** A hint. Inside an `<Exercise>` or `<Hints>` it becomes a rung of the hint ladder. */
export function Hint({ title, children }: Props & { title: string }) {
  return (
    <aside className="not-prose my-6 rounded-lg border border-site-border px-4 py-3 text-sm dark:border-white/8">
      <p className="font-medium text-site-text">Hint: {title}</p>
      <div className="mt-1 text-site-text-secondary">{children}</div>
    </aside>
  );
}
