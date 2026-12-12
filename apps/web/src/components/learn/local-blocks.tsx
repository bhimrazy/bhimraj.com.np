import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { plainCode } from "./code-blocks";
import { FileFold } from "./file-fold";
import { FilesSolution } from "./files-solution";
import { LessonPre } from "./lesson-pre";
import { splitCode } from "./practice/code-children";
import { frameProse, PracticeFrame } from "./practice/frame";
import type { ProjectFile } from "./project";

/**
 * Blocks for the local stages, where the learner works in their own
 * terminal and editor. `remarkLessonCode` has checked them and moved a
 * Terminal's commands and output onto props; `scripts/check-rust.ts --local`
 * runs the same commands in CI.
 */

const blockPre =
  "m-0 overflow-x-auto bg-transparent px-4 py-3 font-mono text-[0.8125rem] leading-[1.7] whitespace-pre [font-variant-ligatures:none] sm:px-5";

/** `[..]` in expected output stands for text that differs per machine; shown as a muted ellipsis. */
function expectedLine(line: string): ReactNode {
  const parts = line.split("[..]");
  return parts.map((part, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional.
    <span key={i}>
      {i > 0 && <span className="text-site-text-tertiary">…</span>}
      {part}
    </span>
  ));
}

const lines = (text: string) => text.replace(/\n$/, "").split("\n");

const subLabel = "px-4 pt-3 text-xs text-site-text-tertiary sm:px-5";

/** Commands with a prompt that copy leaves out. */
function Prompted({ text, windows }: { text: string; windows?: boolean }) {
  const list = lines(text);
  return (
    <code>
      {list.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional.
        <span key={i}>
          <span
            className={cn(
              "before:text-site-text-tertiary before:select-none",
              windows ? "before:content-['PS>_']" : "before:content-['$_']",
            )}
          >
            {line}
          </span>
          {/* Between lines only: a pasted trailing newline would run the last command. */}
          {i < list.length - 1 && "\n"}
        </span>
      ))}
    </code>
  );
}

/**
 * `<Terminal>`: commands to type, then what they print. Each command gets a
 * `$` prompt that copy leaves out; a `powershell` form, where Windows
 * differs, is shown under the first. Anything else inside (what to do when
 * the output differs) folds into "If you see something else".
 */
export function Terminal({
  commands,
  powershell,
  output,
  expect,
  exit,
  children,
}: {
  commands: string;
  powershell?: string;
  output?: string;
  expect?: string;
  exit?: string;
  children?: ReactNode;
}) {
  const help = splitCode(children).rest.filter(
    (node) => typeof node !== "string" || node.trim() !== "",
  );
  const failing = expect !== undefined || exit !== undefined;
  return (
    <PracticeFrame
      label="Terminal"
      title={lines(commands).join(", ")}
      note={
        failing
          ? `This one fails on purpose${expect ? ` with ${expect}` : ""}.`
          : undefined
      }
    >
      {powershell === undefined ? (
        <LessonPre
          label="Commands"
          copyLabel="Copy commands"
          gutter
          className={blockPre}
        >
          <Prompted text={commands} />
        </LessonPre>
      ) : (
        <>
          {/* biome-ignore lint/a11y/useSemanticElements: fieldset is for form controls; this groups a label with its commands. */}
          <div role="group" aria-label="macOS and Linux">
            <p className={subLabel}>macOS, Linux</p>
            <LessonPre
              label="Commands for macOS and Linux"
              copyLabel="Copy macOS/Linux commands"
              gutter
              className={cn(blockPre, "pt-1")}
            >
              <Prompted text={commands} />
            </LessonPre>
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: as above. */}
          <div
            role="group"
            aria-label="Windows PowerShell"
            className="border-t border-site-border dark:border-white/8"
          >
            <p className={subLabel}>Windows (PowerShell)</p>
            <LessonPre
              label="Commands for Windows PowerShell"
              copyLabel="Copy PowerShell commands"
              gutter
              className={cn(blockPre, "pt-1")}
            >
              <Prompted text={powershell} windows />
            </LessonPre>
          </div>
        </>
      )}
      {output !== undefined && (
        <div className="border-t border-site-border dark:border-white/8">
          <p className={subLabel}>You should see</p>
          <LessonPre
            copy={false}
            label="Expected output"
            className={cn(blockPre, "pt-1 text-site-text-secondary")}
          >
            <code>
              {lines(output).map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional.
                <span key={i}>
                  {expectedLine(line)}
                  {"\n"}
                </span>
              ))}
            </code>
          </LessonPre>
        </div>
      )}
      {help.length > 0 && (
        <details className="group/help border-t border-site-border dark:border-white/8">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-b-xl px-4 text-sm font-medium text-site-text-secondary group-open/help:rounded-none hover:bg-site-bg-secondary hover:text-site-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-accent sm:px-5 [&::-webkit-details-marker]:hidden">
            <span
              aria-hidden
              className="size-1.5 -rotate-45 border-r-[1.5px] border-b-[1.5px] border-current transition-transform group-open/help:rotate-45 motion-reduce:transition-none"
            />
            If you see something else
          </summary>
          <div className={cn(frameProse, "px-4 pt-1 pb-4 sm:px-5")}>{help}</div>
        </details>
      )}
    </PracticeFrame>
  );
}

/**
 * `<Files>`: whole files to create or replace, each with its path in a
 * title bar and a copy button. With `solution`, it waits behind the same
 * confirm as an exercise's solution.
 */
export function Files({
  paths,
  lines,
  solution,
  children,
}: {
  paths: string;
  /** Each file's line count, one per line; long files start folded. */
  lines?: string;
  solution?: boolean;
  children?: ReactNode;
}) {
  const list = paths.split("\n");
  const counts = (lines ?? "").split("\n").map(Number);
  const card = (
    <PracticeFrame
      label={solution ? "Solution" : "Files"}
      title={list.join(", ")}
      note={list.length === 1 ? "1 file" : `${list.length} files`}
      className={solution ? "my-0" : undefined}
    >
      <div
        data-files
        className="divide-y divide-site-border dark:divide-white/8"
      >
        {splitCode(children).code.map((block, i) => (
          <div key={list[i]} data-practice-code className="min-w-0">
            <FileFold lines={counts[i] ?? 0}>{block}</FileFold>
          </div>
        ))}
      </div>
    </PracticeFrame>
  );
  return solution ? (
    <FilesSolution count={list.length}>{card}</FilesSolution>
  ) : (
    card
  );
}

/**
 * The whole project as it stands before this lesson, folded away: for a
 * learner who skipped a lesson, lost their folder or changed machines.
 * Rendered by the page, not the MDX.
 */
export function ProjectSoFar({
  files,
  asOf,
}: {
  files: ProjectFile[];
  /** Number of the last lesson that changed the project, e.g. "5.2". */
  asOf: string;
}) {
  const pasted = files.filter((f) => !f.url).length;
  const fetched = files.length - pasted;
  return (
    <details data-project>
      <summary>Project so far: the files as of lesson {asOf}</summary>
      <p>
        Skipped a lesson, or starting on another computer? Copy these {pasted}{" "}
        files into your project folder (the one with <code>Cargo.toml</code>)
        {fetched > 0 &&
          `, download the ${fetched === 1 ? "other one" : `other ${fetched}`}`}{" "}
        and carry on from here.
      </p>
      {files.map((file) => (
        <div
          key={file.path}
          className="not-prose my-4 overflow-hidden rounded-lg border border-site-border bg-site-card dark:border-white/8"
        >
          <p className="border-b border-site-border px-4 py-2 font-mono text-xs text-site-text-tertiary sm:px-5 dark:border-white/8">
            {file.path}
          </p>
          {file.url ? (
            <p className="px-4 py-3 text-sm text-site-text-secondary sm:px-5">
              <a
                href={file.url}
                className="font-medium text-site-accent-text underline decoration-site-accent/50 underline-offset-4 hover:decoration-site-accent"
              >
                Open {file.path}
              </a>{" "}
              in your browser and save it as <code>{file.path}</code> in the
              project folder.
            </p>
          ) : (
            <LessonPre label={file.path} gutter className={blockPre}>
              {plainCode(file.code)}
            </LessonPre>
          )}
        </div>
      ))}
    </details>
  );
}
