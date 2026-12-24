"use client";

import {
  CheckCircledIcon,
  CircleIcon,
  CrossCircledIcon,
  ExclamationTriangleIcon,
  ExternalLinkIcon,
  InfoCircledIcon,
  MinusCircledIcon,
} from "@radix-ui/react-icons";
import { type ReactNode, useId, useState } from "react";
import { RUSTC_STYLE, rustcLine } from "@/components/mdx/rustc-output";
import { focusRing } from "@/components/surface";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kicker } from "./chrome";
import {
  type DiagnosticView,
  type RunView,
  stdoutDifference,
  type TestRow,
} from "./run-view";
import type { RunnerState } from "./use-runner";

const label = cn(kicker, "text-site-text-tertiary");

function Disclosure({
  summary,
  children,
  open,
}: {
  summary: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="group/d" open={open}>
      <summary
        className={cn(
          "inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm text-site-text-secondary hover:text-site-text md:pointer-fine:min-h-8 [&::-webkit-details-marker]:hidden",
          focusRing,
        )}
      >
        <span
          aria-hidden
          className="inline-block transition-transform group-open/d:rotate-90 motion-reduce:transition-none"
        >
          ›
        </span>
        {summary}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/** Text that keeps its columns; scrolls sideways and is reachable by keyboard. */
function Mono({
  children,
  name,
  className,
}: {
  children: ReactNode;
  name: string;
  className?: string;
}) {
  return (
    <section
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be focusable to scroll by keyboard.
      tabIndex={0}
      aria-label={name}
      className={cn(
        "lesson-output-pre lesson-output-scroll rounded-lg border border-site-border/60 bg-site-bg-secondary px-3 py-2.5 text-site-text dark:border-white/8",
        focusRing,
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Compiler output in rustc's colours, still plain text. */
function RustcText({ text }: { text: string }) {
  return text.split("\n").map((line, i) => (
    // eslint-disable-next-line react/no-array-index-key -- lines are positional.
    <span key={i}>
      {i > 0 && "\n"}
      {rustcLine(line).map((part, j) =>
        part.kind ? (
          // eslint-disable-next-line react/no-array-index-key -- parts are positional.
          <span key={j} className={RUSTC_STYLE[part.kind].className}>
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </span>
  ));
}

/** `code` in a gloss or help line as inline code; still text, never HTML. */
function Prose({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      // eslint-disable-next-line react/no-array-index-key -- parts are positional.
      <code key={i}>{part.slice(1, -1)}</code>
    ) : (
      part
    ),
  );
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function Warnings({ warnings }: { warnings: DiagnosticView[] }) {
  if (warnings.length === 0) return null;
  return (
    <Disclosure
      summary={`${plural(warnings.length, "warning")} (your code still ran)`}
    >
      <div className="space-y-2">
        {warnings.map((w, i) => (
          <Mono
            // eslint-disable-next-line react/no-array-index-key -- warnings have no identity and never reorder.
            key={i}
            name="Compiler warning"
          >
            <RustcText
              text={`warning${w.code ? `[${w.code}]` : ""}: ${w.message}\n${w.snippet}`}
            />
          </Mono>
        ))}
      </div>
    </Disclosure>
  );
}

function ErrorCard({
  error,
  expected,
  onGoToLine,
}: {
  error: DiagnosticView;
  expected: boolean;
  onGoToLine?: (line: number, column: number | null) => void;
}) {
  const Icon = expected ? InfoCircledIcon : ExclamationTriangleIcon;
  const headline = expected
    ? "This is the error this lesson is about"
    : error.line
      ? `The compiler stopped at line ${error.line}`
      : "The compiler stopped";
  return (
    <div
      className={cn(
        "space-y-3 border-l-2 pl-4",
        expected ? "border-site-border-hover" : "border-site-danger",
      )}
    >
      <p className="flex items-start gap-2 font-medium text-site-text">
        <Icon
          aria-hidden
          className={cn(
            "mt-1 size-4 shrink-0",
            expected ? "text-site-text-secondary" : "text-site-danger",
          )}
        />
        <span className="min-w-0 text-pretty [overflow-wrap:anywhere]">
          {headline}
          {expected && error.line ? ` (line ${error.line})` : ""}:{" "}
          <Prose text={error.message} />
          {/* rustc's label can hold the key words; the snippet may scroll them out of view. */}
          {error.label && (
            <span className="mt-0.5 block text-sm font-normal text-site-text-secondary">
              <Prose text={error.label} />
            </span>
          )}
        </span>
      </p>
      {error.gloss && (
        <p className="text-sm leading-relaxed text-pretty text-site-text-secondary">
          <span className="text-site-text">In plain words:</span>{" "}
          <Prose text={error.gloss} />
        </p>
      )}
      <Mono name="Compiler output">
        <RustcText
          text={`error${error.code ? `[${error.code}]` : ""}: ${error.message}\n${error.snippet}`}
        />
      </Mono>
      {error.help.length > 0 && (
        <div className="flex gap-2 text-sm">
          <InfoCircledIcon
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-site-text-tertiary"
          />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-site-text">The compiler suggests</p>
            {error.help.map((h) => (
              <div key={`${h.text}\n${h.code}`} className="mt-1">
                <p className="leading-relaxed text-pretty text-site-text-secondary">
                  {h.text}
                </p>
                {h.code && (
                  <Mono name="Suggested change" className="mt-1.5">
                    <RustcText text={h.code} />
                  </Mono>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-5">
        {error.line !== null && onGoToLine && (
          <Button
            type="button"
            variant="underline"
            size="inline"
            onClick={() => onGoToLine(error.line as number, error.column)}
          >
            Go to line {error.line}
          </Button>
        )}
        {error.docUrl && (
          <a
            href={error.docUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "underline", size: "inline" })}
          >
            {error.code} in the Rust error index
            <ExternalLinkIcon aria-hidden className="size-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>
    </div>
  );
}

function CompileErrors({
  view,
  onGoToLine,
}: {
  view: Extract<RunView, { kind: "compile-error" }>;
  onGoToLine?: (line: number, column: number | null) => void;
}) {
  const [all, setAll] = useState(false);
  const [first, ...rest] = view.errors;
  const id = useId();
  return (
    <div className="space-y-4">
      {view.missing && (
        <p className="text-sm leading-relaxed text-pretty text-site-text-secondary">
          The checks call <code>{view.missing}</code>, and your code doesn't
          define it yet. Keep its name and signature as the starter has them.
        </p>
      )}
      {first && (
        <ErrorCard
          error={first}
          expected={view.expected}
          onGoToLine={onGoToLine}
        />
      )}
      {rest.length > 0 && (
        <div className="flex flex-col items-start gap-4">
          <Button
            type="button"
            variant="underline"
            size="inline"
            aria-expanded={all}
            aria-controls={id}
            onClick={() => setAll(!all)}
          >
            {all
              ? "Show only the first error"
              : `Show all ${view.errors.length} errors (later ones are often caused by the first)`}
          </Button>
          <div id={id} hidden={!all} className="space-y-4 self-stretch">
            {rest.map((e, i) => (
              <ErrorCard
                // eslint-disable-next-line react/no-array-index-key -- errors never reorder within one result.
                key={i}
                error={e}
                expected={false}
                onGoToLine={onGoToLine}
              />
            ))}
          </div>
        </div>
      )}
      <Warnings warnings={view.warnings} />
    </div>
  );
}

const ROW_ICON = {
  passed: { Icon: CheckCircledIcon, word: "Passed", tone: "text-site-success" },
  failed: { Icon: CrossCircledIcon, word: "Failed", tone: "text-site-danger" },
  ignored: {
    Icon: MinusCircledIcon,
    word: "Skipped",
    tone: "text-site-text-tertiary",
  },
  "not-run": {
    Icon: MinusCircledIcon,
    word: "Not run",
    tone: "text-site-text-tertiary",
  },
} as const;

/** The checks of a test-checked exercise, before or after a Check. */
export function Checklist({
  rows,
  pending = false,
}: {
  rows: TestRow[];
  /** Not checked yet: hollow markers, no result words. */
  pending?: boolean;
}) {
  const firstFail = rows.findIndex((r) => r.status === "failed");
  return (
    <ul className="space-y-1">
      {rows.map((row, i) => {
        const { Icon, word, tone } = pending
          ? {
              Icon: CircleIcon,
              word: "Not checked yet",
              tone: "text-site-text-tertiary",
            }
          : ROW_ICON[row.status];
        const line = (
          <span className="flex items-start gap-2.5">
            <Icon aria-hidden className={cn("mt-1 size-4 shrink-0", tone)} />
            <span className="text-site-text">
              <span className="sr-only">{word}: </span>
              {row.title}
              {row.status === "not-run" && !pending && (
                <span className="text-site-text-tertiary"> · not run</span>
              )}
            </span>
          </span>
        );
        if (row.status !== "failed" || pending) {
          return (
            <li key={row.name} className="py-1 text-sm">
              {line}
            </li>
          );
        }
        return (
          <li key={row.name} className="text-sm">
            <details open={i === firstFail} className="group/row">
              <summary
                className={cn(
                  "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md md:pointer-fine:min-h-8 [&::-webkit-details-marker]:hidden",
                  focusRing,
                )}
              >
                {line}
                <span
                  aria-hidden
                  className="text-site-text-tertiary transition-transform group-open/row:rotate-90 motion-reduce:transition-none"
                >
                  ›
                </span>
              </summary>
              <div className="mt-1 mb-2 ml-6.5 space-y-2">
                {row.actual !== undefined && (
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-xs">
                    <dt className="text-site-text-secondary">Your result</dt>
                    <dd className="overflow-x-auto whitespace-pre text-site-text">
                      {row.actual}
                    </dd>
                    <dt className="text-site-text-secondary">Expected</dt>
                    <dd className="overflow-x-auto whitespace-pre text-site-text">
                      {row.expected}
                    </dd>
                  </dl>
                )}
                {row.message && <Mono name="Check message">{row.message}</Mono>}
                {row.printed && (
                  <div>
                    <p className={label}>It printed</p>
                    <Mono name="What the check printed" className="mt-1">
                      {row.printed}
                    </Mono>
                  </div>
                )}
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

function Lines({
  text,
  mark,
  name,
}: {
  text: string;
  mark: number | null;
  name: string;
}) {
  const lines = text === "" ? [""] : text.split("\n");
  return (
    <Mono name={name}>
      {lines.map((l, i) => (
        <span
          // eslint-disable-next-line react/no-array-index-key -- lines are positional.
          key={i}
          className={cn(
            "block",
            i + 1 === mark &&
              "-mx-3 border-l-2 border-site-accent bg-site-accent-subtle pr-3 pl-2.5",
          )}
        >
          {l || " "}
        </span>
      ))}
    </Mono>
  );
}

function StdoutCheck({
  view,
}: {
  view: Extract<RunView, { kind: "stdout-check" }>;
}) {
  const { comparison: c } = view;
  if (c.ok) {
    return (
      <div className="space-y-3">
        <p className="flex items-start gap-2 font-medium text-site-text">
          <CheckCircledIcon
            aria-hidden
            className="mt-1 size-4 shrink-0 text-site-success"
          />
          Your output matches the expected output, line for line.
        </p>
        <Mono name="Program output">{c.actual}</Mono>
        <Warnings warnings={view.warnings} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 font-medium text-site-text">
        <CrossCircledIcon
          aria-hidden
          className="mt-1 size-4 shrink-0 text-site-danger"
        />
        <span>Not yet. {stdoutDifference(c)}</span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <p className={label}>Your output</p>
          <div className="mt-1">
            <Lines
              text={c.actual}
              mark={c.firstDifference}
              name="Your output"
            />
          </div>
        </div>
        <div className="min-w-0">
          <p className={label}>Expected</p>
          <div className="mt-1">
            <Lines
              text={c.expected}
              mark={c.firstDifference}
              name="Expected output"
            />
          </div>
        </div>
      </div>
      <Warnings warnings={view.warnings} />
    </div>
  );
}

export type FallbackActions = {
  onRetry: () => void;
  /** The code as it is when called. */
  playgroundUrl: () => string;
  onCopy: () => void;
};

/** Network, rate limit, timeouts: the same three ways forward every time. */
function Unreachable({
  view,
  actions,
}: {
  view: Extract<RunView, { kind: "unreachable" }>;
  actions: FallbackActions;
}) {
  const refreshHref = (e: { currentTarget: HTMLAnchorElement }) => {
    e.currentTarget.href = actions.playgroundUrl();
  };
  const what = view.offline
    ? "You are offline, so the code can't reach the Rust Playground."
    : view.reason === "rate-limited"
      ? "The Rust Playground is busy. It is a free, shared service; try again in a minute."
      : view.reason === "client-timeout"
        ? "The Rust Playground didn't answer within 20 seconds."
        : view.reason === "disabled"
          ? "Running code on this page is switched off for now. The Rust Playground runs it just the same."
          : view.reason === "server"
            ? "The Rust Playground returned an error."
            : "Could not reach the Rust Playground.";
  return (
    <div className="space-y-3">
      <p className="text-pretty text-site-text">
        {what}{" "}
        <span className="text-site-text-secondary">
          Your code is saved in this browser.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {view.reason !== "disabled" && (
          <Button
            type="button"
            onClick={actions.onRetry}
            variant="outline-strong"
            size="touch-sm"
          >
            Try again
          </Button>
        )}
        <a
          href={actions.playgroundUrl()}
          // The code may change after this renders; every way of opening
          // the link (click, middle-click, context menu, keyboard) sees it.
          onPointerDown={refreshHref}
          onFocus={refreshHref}
          onContextMenu={refreshHref}
          onClick={refreshHref}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({
            variant: "outline-strong",
            size: "touch-sm",
          })}
        >
          Open in Rust Playground
          <ExternalLinkIcon aria-hidden className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <Button
          type="button"
          onClick={actions.onCopy}
          variant="outline-strong"
          size="touch-sm"
        >
          Copy code
        </Button>
      </div>
      {view.detail && (
        <Disclosure summary="What the playground said">
          <Mono name="Playground reply">{view.detail}</Mono>
        </Disclosure>
      )}
    </div>
  );
}

function ViewBody({
  view,
  onGoToLine,
  actions,
}: {
  view: RunView;
  onGoToLine?: (line: number, column: number | null) => void;
  actions: FallbackActions;
}) {
  switch (view.kind) {
    case "ran":
      return (
        <div className="space-y-3">
          {view.stdout === "" ? (
            <p className="text-sm text-site-text-secondary">
              It ran and printed nothing.
            </p>
          ) : (
            <Mono name="Program output">{view.stdout.replace(/\n$/, "")}</Mono>
          )}
          {view.stderr && (
            <div>
              <p className={label}>Printed to stderr</p>
              <Mono name="Program stderr" className="mt-1">
                {view.stderr}
              </Mono>
            </div>
          )}
          <Warnings warnings={view.warnings} />
        </div>
      );
    case "compile-error":
      return <CompileErrors view={view} onGoToLine={onGoToLine} />;
    case "panic":
      return (
        <div className="space-y-3 border-l-2 border-site-danger pl-4">
          <p className="flex items-start gap-2 font-medium text-site-text">
            <ExclamationTriangleIcon
              aria-hidden
              className="mt-1 size-4 shrink-0 text-site-danger"
            />
            {view.panicked
              ? "Compiled, then stopped while running"
              : "Compiled, then exited with an error"}
            {view.line ? ` at line ${view.line}` : ""}
          </p>
          {view.panicked && (
            <p className="text-sm leading-relaxed text-pretty text-site-text-secondary">
              <span className="text-site-text">In Python terms:</span> an
              uncaught exception. Rust calls it a panic.
            </p>
          )}
          {view.message && (
            <Mono name={view.panicked ? "Panic message" : "Error output"}>
              {view.message}
            </Mono>
          )}
          {view.stdout && (
            <div>
              <p className={label}>Output before it stopped</p>
              <Mono name="Program output" className="mt-1">
                {view.stdout.replace(/\n$/, "")}
              </Mono>
            </div>
          )}
          {view.line !== null && onGoToLine && (
            <Button
              type="button"
              variant="underline"
              size="inline"
              onClick={() => onGoToLine(view.line as number, null)}
            >
              Go to line {view.line}
            </Button>
          )}
        </div>
      );
    case "tests":
      return (
        <div className="space-y-3">
          {view.rows.length > 0 &&
            view.raw === undefined &&
            view.rows.every((r) => r.status === "passed") && (
              <p className="flex items-start gap-2 font-medium text-site-text">
                <CheckCircledIcon
                  aria-hidden
                  className="mt-1 size-4 shrink-0 text-site-success"
                />
                {view.rows.length === 1
                  ? "Your code passes the check below."
                  : `Your code passes all ${view.rows.length} checks below.`}
              </p>
            )}
          <Checklist rows={view.rows} />
          {view.raw !== undefined && (
            <Disclosure summary="The checks' own output" open>
              <Mono name="Test output">{view.raw}</Mono>
            </Disclosure>
          )}
          <Warnings warnings={view.warnings} />
        </div>
      );
    case "stdout-check":
      return <StdoutCheck view={view} />;
    case "timeout":
      return (
        <p className="text-pretty text-site-text">
          Your program ran for more than 10 seconds and the playground stopped
          it.{" "}
          <span className="text-site-text-secondary">
            Is there a loop that never ends?
          </span>
        </p>
      );
    case "output-limit":
      return (
        <p className="text-pretty text-site-text">
          Your program printed more than the playground keeps, so it was
          stopped.{" "}
          <span className="text-site-text-secondary">
            Is a <code>println!</code> inside a loop that never ends?
          </span>
        </p>
      );
    case "unreachable":
      return <Unreachable view={view} actions={actions} />;
  }
}

/**
 * The output panel under a block's action bar. Keeps the last result in
 * place while a new run is in flight (dimmed, tagged), so the page below
 * doesn't jump. Everything is rendered as text, never as HTML.
 */
export function RunResultPanel({
  state,
  idle,
  idleLabel,
  footer,
  onGoToLine,
  actions,
  panelRef,
}: {
  state: Pick<RunnerState, "running" | "last" | "stale">;
  /** Shown before the first run. */
  idle?: ReactNode;
  idleLabel?: string;
  footer?: ReactNode;
  onGoToLine?: (line: number, column: number | null) => void;
  actions: FallbackActions;
  panelRef?: React.Ref<HTMLElement>;
}) {
  const { running, last, stale } = state;
  const old = !!last && (stale || !!running);
  const checked =
    last?.outcome.view.kind === "tests" ||
    (last?.mode === "check" && last.outcome.view.kind === "stdout-check");
  const heading =
    !last && idleLabel ? idleLabel : checked ? "Checks" : "Output";
  return (
    <section
      ref={panelRef}
      aria-label={heading}
      aria-busy={!!running}
      className="relative border-t border-site-border px-4 py-4 sm:px-5 dark:border-white/8"
    >
      {running && (
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-0.5 overflow-hidden motion-reduce:hidden"
        >
          <div className="h-full w-1/3 animate-indeterminate bg-site-accent" />
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
        <p className={label}>{heading}</p>
        {old && (
          <p className="text-xs text-site-text-tertiary">
            · from your previous run
          </p>
        )}
        {last?.outcome.recorded && !old && (
          <p className="text-xs text-site-text-tertiary">
            · {last.outcome.recorded}
          </p>
        )}
      </div>
      {last ? (
        <div
          className={cn(
            "transition-opacity motion-reduce:transition-none",
            // The tag says it's old; dimming more would cost contrast.
            old && "opacity-85",
          )}
        >
          <ViewBody
            view={last.outcome.view}
            onGoToLine={onGoToLine}
            actions={actions}
          />
          {last.outcome.raw && last.outcome.view.kind !== "unreachable" && (
            <div className="mt-3">
              <Disclosure summary="Raw compiler output">
                <Mono name="Raw compiler output">
                  <RustcText text={last.outcome.raw} />
                </Mono>
              </Disclosure>
            </div>
          )}
        </div>
      ) : (
        (idle ?? (
          <p className="text-sm text-site-text-tertiary">
            Output appears here.
          </p>
        ))
      )}
      {footer}
    </section>
  );
}
