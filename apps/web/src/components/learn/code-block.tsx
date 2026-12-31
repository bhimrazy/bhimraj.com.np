"use client";

import {
  ArrowRightIcon,
  CheckIcon,
  DotsHorizontalIcon,
  ExternalLinkIcon,
  ResetIcon,
} from "@radix-ui/react-icons";
import Link from "next/link";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  problemMessage,
  requestPersistence,
  saveItem,
} from "@/components/resources/learning-db";
import { focusRing } from "@/components/surface";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { AiChip, aiReason } from "./ai-label";
import type { AiMode } from "./catalog";
import { itemTitle, kicker } from "./chrome";
import { describeDiff, diffCode } from "./code-diff";
import { CodeEditor } from "./editor/code-editor";
import type { EditorHandle } from "./editor/codemirror";
import {
  type HintContent,
  HintLadder,
  menuContent,
  menuItem,
  SolutionConfirm,
  SolutionPanel,
  StuckMenu,
  TestsPanel,
} from "./exercise-help";
import { useCourseProgress, useLesson } from "./lesson-provider";
import { lessonState } from "./progress";
import { Checklist, RunResultPanel } from "./run-result";
import { meansStop } from "./run-session";
import { checkFailure, errorTutorPrompt, type RunOutcome } from "./run-view";
import { assembleTestProgram, learnerLineCount } from "./runner/harness";
import {
  PLAYGROUND_RUN_ENABLED,
  playgroundUrl,
  type RecordedOutput,
} from "./runner/playground";
import { lessonTutorPrompt } from "./tutor-prompt";
import { draftRev, useDraft } from "./use-draft";
import { useRunner, useRunPhase } from "./use-runner";

export type CodeBlockProps = {
  kind: "playground" | "exercise";
  id?: string;
  /** The starter (or the playground's code), verbatim. */
  code: string;
  /** Shiki's rendering of `code`, shown until the editor loads. */
  staticCode: ReactNode;
  /** The error code the code is meant to fail with. */
  expect?: string;
  /** Output differs between runs: no recorded output, no reuse. */
  fresh?: boolean;
  /** `outputs.json` entries for the unmodified code. */
  recorded?: { run?: RecordedOutput; check?: RecordedOutput };
  ai?: AiMode;
  check?: "tests" | "stdout";
  tests?: string;
  testNames?: string[];
  expected?: string;
  solution?: string;
  hints?: HintContent[];
};

const SYMBOLS = [
  "{",
  "}",
  "(",
  ")",
  ";",
  ":",
  "&",
  "!",
  "_",
  "<",
  ">",
  '"',
  "=",
  "->",
];

const iconButton = cn(
  "inline-flex size-11 items-center justify-center rounded-md text-site-text-tertiary transition-colors hover:bg-site-bg-secondary hover:text-site-text md:pointer-fine:size-8 [&_svg]:size-3.5",
  focusRing,
);

const humanName = (name: string) => name.replace(/_+/g, " ").trim();

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isCoarse = () => window.matchMedia("(pointer: coarse)").matches;

// The browser is asked once per page, after the first passed check.
let askedPersistence = false;

/**
 * A runnable lesson block. `Playground`: edit and Run. `Exercise`: Check
 * against hidden tests or an expected output, plus hints, the solution and
 * the "Stuck?" menu. Layout, top to bottom: header strip, editor, action bar,
 * result panel, help.
 */
export function CodeBlock(props: CodeBlockProps) {
  const {
    kind,
    id,
    code: starter,
    staticCode,
    fresh,
    recorded,
    check,
    tests,
    expected,
    solution,
    hints = [],
    ai,
  } = props;
  const isExercise = kind === "exercise";
  const {
    course,
    lesson,
    items: manifest,
    next,
    tools,
    ai: lessonAi,
    setDone,
  } = useLesson();
  // The lesson header already shows its mode; repeat it only when this exercise differs.
  const showAi = isExercise && ai && ai !== lessonAi;
  const { items, status: storage, report } = useCourseProgress();
  const stored = id ? items[id] : undefined;

  const editor = useRef<EditorHandle | null>(null);
  const code = useRef(starter);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const usedRecorded = useRef({ run: false, check: false });
  const runner = useRunner({ fresh });
  const phase = useRunPhase(runner.running?.startedAt ?? null);

  const [announcement, setAnnouncement] = useState("");
  const [notice, setNotice] = useState<{ text: string; undo?: boolean } | null>(
    null,
  );
  const noticeTimer = useRef<number>(undefined);
  const [focused, setFocused] = useState(false);
  // On touch, the symbol row stays once shown, so the action bar never
  // moves under a finger that is on its way to Check.
  const [symbols, setSymbols] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [coarse, setCoarse] = useState(false);
  const [mac, setMac] = useState(false);
  const [loadNow, setLoadNow] = useState(false);
  const [hintsOpen, setHintsOpen] = useState(0);
  const [solutionState, setSolutionState] = useState<
    "closed" | "confirm" | "open"
  >("closed");
  // The learner's code, kept in state only while the solution is open.
  const [compared, setCompared] = useState<string | null>(null);
  const solutionDiff = useMemo(
    () =>
      compared === null || !solution ? null : diffCode(compared, solution),
    [compared, solution],
  );
  const [completed, setCompleted] = useState(false);
  const [testsOpen, setTestsOpen] = useState(false);
  // After a pass that used the solution: a one-line explanation, or skipped.
  const [explainState, setExplainState] = useState<
    "open" | "saved" | "skipped"
  >("open");
  const [explanation, setExplanation] = useState("");
  const testsId = useId();
  const hintId = useId();
  const headingId = useId();
  const aiReasonId = useId();
  const solutionId = useId();
  const hintList = useRef<HTMLOListElement>(null);
  const showSolutionButton = useRef<HTMLButtonElement>(null);
  // Focus to move once the next render has put the target on the page.
  const pendingFocus = useRef<(() => void) | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const focusSoon = (move: () => void) => {
    pendingFocus.current = move;
    setFocusRequest((n) => n + 1);
  };
  // Runs once per focusSoon() call.
  useEffect(() => {
    const move = pendingFocus.current;
    if (!move) return;
    pendingFocus.current = null;
    // After the frame, so a closing menu doesn't take focus back.
    window.requestAnimationFrame(move);
  }, [focusRequest]);

  // Hide the symbol row only once the block is off screen.
  useEffect(() => {
    const el = root.current;
    if (!symbols || !el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setSymbols(false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [symbols]);

  useEffect(() => {
    setCoarse(isCoarse());
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  const openHints = Math.max(hintsOpen, stored?.hints ?? 0);
  const solutionOpen = solutionState === "open";

  const announce = useCallback((text: string) => {
    // Same text twice in a row: clear first so it's read again.
    setAnnouncement("");
    window.requestAnimationFrame(() => setAnnouncement(text));
  }, []);

  const showNotice = useCallback(
    (text: string, opts: { undo?: boolean; ms?: number } = {}) => {
      window.clearTimeout(noticeTimer.current);
      setNotice({ text, undo: opts.undo });
      announce(text);
      noticeTimer.current = window.setTimeout(
        () => setNotice(null),
        opts.ms ?? 4000,
      );
    },
    [announce],
  );
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const rev = draftRev(starter, tests);
  const draft = useDraft({
    course,
    item: id,
    rev,
    initial: starter,
    onError: report,
    onRestore: (found) => {
      code.current = found.code;
      if (editor.current)
        editor.current.replace(found.code, { history: false });
      else setLoadNow(true);
    },
  });

  const { edited: runnerEdited } = runner;
  const { changed: draftChanged } = draft;
  const onChange = useCallback(
    (next: string) => {
      code.current = next;
      runnerEdited(next);
      draftChanged(next);
      setCompared((open) => (open === null ? null : next));
    },
    [runnerEdited, draftChanged],
  );

  /** Replace the code as one undoable step (or directly, before the editor loads). */
  const replaceCode = (next: string) => {
    if (editor.current) {
      editor.current.replace(next);
    } else {
      onChange(next);
      setLoadNow(true);
    }
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(done);
    } catch {
      showNotice("Couldn't copy. Select the code and copy it by hand.");
    }
  };

  const programFor = (learner: string) =>
    isExercise && check === "tests" && tests !== undefined
      ? assembleTestProgram(learner, tests)
      : learner;

  const afterResult = (outcome: RunOutcome | null) => {
    if (!outcome) return;
    window.clearTimeout(noticeTimer.current);
    setNotice(null);
    announce(outcome.status);
    const el = panel.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top > window.innerHeight || box.bottom < 0) {
      el.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  };

  const beforeRun = () => {
    // On a phone, close the keyboard so the result is visible.
    if (coarse) editor.current?.view.contentDOM.blur();
    announce(isExercise ? "Running your code" : "Running");
  };

  const context = (learner: string) => ({
    check,
    expectedStdout: expected,
    testNames: props.testNames,
    learnerLines: learnerLineCount(learner),
    expect: props.expect,
  });

  const run = async () => {
    if (runner.running) return;
    draft.flush();
    const learner = code.current;
    const useRecorded =
      learner === starter && !usedRecorded.current.run && recorded?.run;
    if (useRecorded) usedRecorded.current.run = true;
    else beforeRun();
    const outcome = await runner.run(
      { code: learner, tests: false },
      // A plain Run of an exercise is never judged.
      { ...context(learner), check: undefined },
      {
        mode: "run",
        code: learner,
        recorded: useRecorded ? recorded.run : undefined,
      },
    );
    afterResult(outcome);
  };

  const checkCode = async () => {
    if (runner.running || !id) return;
    setCompleted(false);
    draft.flush();
    const learner = code.current;
    const useRecorded =
      learner === starter && !usedRecorded.current.check && recorded?.check;
    if (useRecorded) usedRecorded.current.check = true;
    else beforeRun();
    const outcome = await runner.run(
      { code: programFor(learner), tests: check === "tests" },
      context(learner),
      {
        mode: "check",
        code: learner,
        recorded: useRecorded ? recorded.check : undefined,
      },
    );
    afterResult(outcome);
    if (!outcome?.check) return;
    const passed = outcome.check === "passed";
    const firstPass = passed && stored?.state !== "passed";
    // The first check, and the first pass with the help it took.
    if (!stored?.attempts || firstPass) {
      const revealed = solutionOpen || stored?.revealed === true;
      capture("course_answer", {
        course,
        item: id,
        kind: "exercise",
        correct: passed,
        checks: (stored?.attempts ?? 0) + 1,
        ...(!passed && { failure: checkFailure(outcome.view) }),
        ...(openHints > 0 && { hints: openHints }),
        ...(revealed && { revealed }),
      });
    }
    try {
      await saveItem({
        course,
        item: id,
        kind: "exercise",
        state: passed ? "passed" : "wrong",
        attempt: true,
      });
    } catch (error) {
      // The result still shows; the page says why it can't be kept.
      report(error);
      return;
    }
    if (!firstPass) return;
    if (!askedPersistence) {
      askedPersistence = true;
      requestPersistence();
    }
    // The last exercise of the lesson to pass completes the lesson.
    const exercises = manifest.filter((m) => m.kind === "exercise");
    const allPass = exercises.every(
      (m) => m.id === id || items[m.id]?.state === "passed",
    );
    if (allPass && lessonState(items, lesson) !== "done") {
      await setDone(true).catch(() => {});
      setCompleted(true);
    }
  };

  const primary = isExercise ? checkCode : run;

  const reset = () => {
    if (code.current === starter) {
      showNotice("This is already the starter code.");
      return;
    }
    replaceCode(starter);
    draft.dismiss();
    showNotice("Reset to the starter code.", {
      undo: !!editor.current,
      ms: 10000,
    });
  };

  const goToLine = (line: number, column: number | null) => {
    if (editor.current) editor.current.goTo(line, column);
    else setLoadNow(true);
  };

  const saveHelp = (change: { hints?: number; revealed?: boolean }) => {
    if (!id) return;
    saveItem({
      course,
      item: id,
      kind: "exercise",
      state: stored?.state ?? "seen",
      ...change,
    }).catch(report);
  };

  const openNextHint = () => {
    const n = Math.min(openHints + 1, hints.length);
    setHintsOpen(n);
    saveHelp({ hints: n });
    announce(`Hint ${n} of ${hints.length}: ${hints[n - 1]?.title}`);
    // The new hint takes focus: the button that opened it may be gone.
    focusSoon(() =>
      (hintList.current?.lastElementChild as HTMLElement | null)?.focus(),
    );
  };

  const failedChecks =
    stored && stored.state !== "passed" ? stored.attempts : 0;

  const showSolution = () => {
    if (!solution || !id) return;
    setSolutionState("open");
    setCompared(code.current);
    if (!stored?.revealed) {
      capture("solution_shown", {
        course,
        item: id,
        checks: stored?.attempts ?? 0,
        hints: openHints,
        passed: stored?.state === "passed",
      });
    }
    saveHelp({ revealed: true });
    announce(
      `The solution is below your code. Your code is unchanged. ${describeDiff(diffCode(code.current, solution))}`,
    );
  };

  const askSolution = () => {
    if (solutionOpen) return;
    if (failedChecks >= 3 || openHints >= hints.length) showSolution();
    else {
      setSolutionState("confirm");
      announce("Before the solution: a hint might be enough.");
    }
  };

  /** Moves focus past the block, as "skip" and "comments" promise. */
  const focusElement = (el: Element | null | undefined) => {
    if (!(el instanceof HTMLElement)) return;
    if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "-1");
    }
    el.focus({ preventScroll: true });
    el.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  // Only a result for the code in the editor, and only an error in it.
  const current = runner.last && !runner.stale ? runner.last.outcome : null;
  const lastError =
    current?.view.kind === "compile-error" &&
    current.view.errors[0]?.line != null
      ? current.view.errors[0]
      : null;

  const stuck = [
    ...(openHints < hints.length
      ? [
          {
            label: `Show hint ${openHints + 1}: ${hints[openHints].title.toLowerCase()}`,
            onSelect: openNextHint,
            movesFocus: true,
          },
        ]
      : []),
    ...(ai !== "no-ai"
      ? [
          {
            label: lastError
              ? "Ask AI about this error (copies a prompt)"
              : "Ask AI for a nudge (copies a prompt)",
            onSelect: () =>
              copy(
                errorTutorPrompt({
                  code: code.current,
                  check,
                  expectedStdout: expected,
                  testNames: props.testNames,
                  outcome: current,
                }),
                "Copied a prompt for your AI tutor. Paste it into any chat.",
              ),
          },
        ]
      : []),
    ...(solution && !solutionOpen
      ? [
          {
            label: "Show the solution",
            onSelect: askSolution,
            movesFocus: true,
          },
        ]
      : []),
    ...(tools && ai !== "no-ai"
      ? [
          {
            label: "Copy a tutor prompt for the whole lesson",
            onSelect: () =>
              copy(
                lessonTutorPrompt(tools.markdown, tools),
                "Copied. It asks the AI for hints, not answers; assistants don't always follow it.",
              ),
          },
        ]
      : []),
    ...(tools
      ? [
          {
            label: "Copy the lesson as Markdown",
            onSelect: () =>
              copy(tools.markdown, "Copied the lesson as Markdown."),
          },
        ]
      : []),
    {
      label: "Ask in the comments",
      movesFocus: true,
      onSelect: () => {
        focusSoon(() =>
          focusElement(document.getElementById("comments-heading")),
        );
      },
    },
    {
      label: "Skip for now",
      movesFocus: true,
      onSelect: () => {
        focusSoon(() => focusElement(root.current?.nextElementSibling));
      },
    },
  ];

  const statusText = runner.running
    ? phase
    : notice
      ? notice.text
      : runner.stale
        ? "Code changed since the last run"
        : runner.last
          ? runner.last.outcome.status
          : draft.restored
            ? "Your saved code is back"
            : isExercise
              ? "Not checked yet"
              : "Not run yet";

  const running = !!runner.running;
  // The code in the editor just passed: the status line points onward and Check steps back.
  const passedNow =
    !running &&
    !notice &&
    !runner.stale &&
    runner.last?.mode === "check" &&
    runner.last.outcome.check === "passed";
  const exercises = manifest.filter((m) => m.kind === "exercise");
  const lastExercise = isExercise && exercises.at(-1)?.id === id;
  const usedSolution = solutionOpen || stored?.revealed === true;
  const askExplanation =
    passedNow && usedSolution && !stored?.answer && explainState === "open";

  const saveExplanation = async () => {
    const text = explanation.trim();
    if (!id || !text) return;
    try {
      await saveItem({
        course,
        item: id,
        kind: "exercise",
        state: "passed",
        answer: text,
      });
      setExplainState("saved");
      announce("Saved in this browser.");
    } catch (error) {
      report(error);
    }
  };
  const shortcut = `${mac ? "⌘" : "Ctrl"}+Enter`;
  const label = isExercise ? "Exercise" : "Playground";
  const testRows = (props.testNames ?? []).map((name) => ({
    name,
    title: humanName(name),
    status: "not-run" as const,
  }));

  // Before any Check, the panel says what Check looks for.
  const idle = isExercise ? (
    check === "tests" ? (
      <div>
        <p className="mb-2 text-sm text-site-text-secondary">
          {testRows.length === 1
            ? "Check runs this check on your code:"
            : `Check runs these ${testRows.length} checks on your code:`}
        </p>
        <Checklist rows={testRows} pending />
      </div>
    ) : (
      <p className="text-sm text-site-text-tertiary">
        Output appears here. Check compares it with the expected output.
      </p>
    )
  ) : undefined;

  // After a check, the panel already shows the expected output (diff or match).
  const stdoutChecked = runner.last?.outcome.view.kind === "stdout-check";

  const checkedButFailedToCompile =
    runner.last?.mode === "check" &&
    check === "tests" &&
    runner.last.outcome.view.kind === "compile-error";

  return (
    <section
      ref={root}
      id={id ? `ex-${id}` : undefined}
      aria-labelledby={headingId}
      className="code-block not-prose scroll-mt-10"
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          (e.metaKey || e.ctrlKey) &&
          !e.defaultPrevented &&
          !e.repeat &&
          // React bubbles events from portals (the menus) through here too.
          root.current?.contains(e.target as Node) &&
          PLAYGROUND_RUN_ENABLED
        ) {
          e.preventDefault();
          primary();
        }
      }}
    >
      {/* Header strip */}
      <div className="flex min-h-11 items-center gap-2 border-b border-site-border py-1 pr-1.5 pl-4 sm:pl-5 dark:border-white/8">
        <h3 id={headingId} className={cn(kicker, "text-site-text-secondary")}>
          {label}
          {id && <span className="sr-only">: {itemTitle(id, lesson)}</span>}
        </h3>
        {showAi && (
          <AiChip
            mode={ai}
            expanded={aiOpen}
            controls={aiReasonId}
            onToggle={() => setAiOpen((o) => !o)}
          />
        )}
        {draft.restored && (
          <span className="text-xs text-site-text-tertiary">
            · your saved code
          </span>
        )}
        <div className="ml-auto flex items-center">
          <button
            type="button"
            className={iconButton}
            aria-label="Reset to the starter code"
            title="Reset to the starter code"
            onClick={reset}
          >
            <ResetIcon />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              className={iconButton}
              aria-label="More actions"
              title="More actions"
            >
              <DotsHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={menuContent}>
              <DropdownMenuItem
                className={menuItem}
                onClick={() => copy(code.current, "Copied the code.")}
              >
                Copy code
              </DropdownMenuItem>
              <DropdownMenuItem
                className={menuItem}
                onClick={() =>
                  window.open(
                    playgroundUrl(programFor(code.current)),
                    "_blank",
                    "noopener",
                  )
                }
              >
                Open in Rust Playground
                <ExternalLinkIcon aria-hidden className="ml-auto size-3.5" />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {showAi && (
        <p
          id={aiReasonId}
          hidden={!aiOpen}
          className="border-b border-site-border px-4 py-2.5 text-sm text-pretty text-site-text-secondary sm:px-5 dark:border-white/8"
        >
          {aiReason(ai)}
        </p>
      )}

      {draft.elsewhere && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-site-border bg-site-bg-secondary px-4 py-3 sm:px-5 dark:border-white/8">
          <p className="min-w-0 flex-1 basis-60 text-sm text-pretty text-site-text">
            This code was also changed in another tab. The tab that saves last
            wins.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline-strong"
              size="touch-xs"
              onClick={async () => {
                const theirs = await draft.readElsewhere();
                if (theirs !== null && theirs !== code.current) {
                  replaceCode(theirs);
                  showNotice("Loaded the code from the other tab.", {
                    undo: !!editor.current,
                    ms: 10000,
                  });
                }
              }}
            >
              Use the other tab's code
            </Button>
            <Button
              type="button"
              variant="outline-strong"
              size="touch-xs"
              onClick={draft.keepMine}
            >
              Keep this code
            </Button>
          </div>
        </div>
      )}

      {draft.restored?.outdated && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-site-border bg-site-bg-secondary px-4 py-3 sm:px-5 dark:border-white/8">
          <p className="min-w-0 flex-1 basis-60 text-sm text-pretty text-site-text">
            This exercise changed since you saved your code. Keep your code or
            reset to the new starter?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline-strong"
              size="touch-xs"
              onClick={() => draft.accept(code.current)}
            >
              Keep my code
            </Button>
            <Button
              type="button"
              variant="outline-strong"
              size="touch-xs"
              onClick={() => {
                draft.dismiss();
                reset();
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      )}

      <CodeEditor
        staticCode={staticCode}
        initialCode={() => code.current}
        label={`Rust code, ${label.toLowerCase()}`}
        describedBy={hintId}
        load={loadNow}
        onReady={(handle) => {
          editor.current = handle;
        }}
        onChange={onChange}
        onRun={() => PLAYGROUND_RUN_ENABLED && primary()}
        onFocusChange={(isFocused) => {
          setFocused(isFocused);
          if (isFocused && coarse) setSymbols(true);
          if (!isFocused) draft.flush();
        }}
      />

      {symbols && coarse && (
        <div
          aria-label="Insert a symbol"
          role="toolbar"
          className="flex gap-1 overflow-x-auto border-t border-site-border px-2 py-1.5 dark:border-white/8"
        >
          {SYMBOLS.map((s) => (
            <button
              key={s}
              type="button"
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-site-border font-mono text-site-text dark:border-white/10"
              // Keep the editor focused so the keyboard stays up.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                const view = editor.current?.view;
                if (!view) return;
                view.dispatch(view.state.replaceSelection(s));
                view.focus();
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Action bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-site-border px-4 py-3 sm:px-5 dark:border-white/8">
        {PLAYGROUND_RUN_ENABLED ? (
          <>
            <Button
              type="button"
              variant={running || passedNow ? "outline-strong" : "accent"}
              size="touch-sm"
              className="max-sm:w-full"
              onClick={(e) => {
                if (!runner.running) {
                  primary();
                  return;
                }
                const click = { detail: e.detail, at: Date.now() };
                if (meansStop(click, runner.running.startedAt)) runner.stop();
              }}
            >
              {running ? "Stop" : isExercise ? "Check" : "Run"}
            </Button>
            {isExercise && (
              <Button
                type="button"
                variant="outline-strong"
                size="touch-sm"
                className="max-sm:w-full"
                aria-disabled={running}
                onClick={running ? undefined : run}
              >
                Run
              </Button>
            )}
          </>
        ) : (
          <a
            href={playgroundUrl(programFor(starter))}
            target="_blank"
            rel="noreferrer"
            onPointerDown={(e) => {
              e.currentTarget.href = playgroundUrl(programFor(code.current));
            }}
            onFocus={(e) => {
              e.currentTarget.href = playgroundUrl(programFor(code.current));
            }}
            className={buttonVariants({
              variant: "accent",
              size: "touch-sm",
              className: "max-sm:w-full",
            })}
          >
            Open in Rust Playground
            <ExternalLinkIcon aria-hidden className="size-3.5" />
          </a>
        )}
        <p className="min-w-0 flex-1 basis-48 text-sm text-pretty text-site-text-secondary">
          {passedNow ? (
            <>
              <CheckIcon
                aria-hidden
                className="-mt-0.5 mr-1 inline size-4 text-site-success"
              />
              <span className="font-medium text-site-text">Passed.</span>{" "}
              {completed && "The lesson is marked done. "}
              {!lastExercise ? (
                "Keep reading."
              ) : next ? (
                <Link
                  href={next.href}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-sm font-medium text-site-accent-text underline decoration-site-accent/50 underline-offset-4 hover:decoration-site-accent",
                    focusRing,
                  )}
                >
                  Next: {next.number} {next.title}
                  <ArrowRightIcon aria-hidden className="size-3.5" />
                </Link>
              ) : (
                "That's the course."
              )}
            </>
          ) : (
            statusText
          )}
          {notice?.undo && (
            <>
              {" "}
              <Button
                type="button"
                variant="underline"
                size="inline"
                className="min-h-0 pointer-coarse:min-h-11"
                onClick={() => {
                  editor.current?.undo();
                  setNotice(null);
                }}
              >
                Undo
              </Button>
            </>
          )}
        </p>
        <p className="text-xs text-site-text-tertiary max-sm:w-full">
          <span id={hintId} className={focused && !coarse ? "" : "sr-only"}>
            Tab indents. Press Esc, then Tab to leave the editor.
          </span>
          {!focused && !coarse && (
            <span aria-hidden className="pointer-coarse:hidden">
              {shortcut} to {isExercise ? "check" : "run"}
            </span>
          )}
        </p>
      </div>

      <RunResultPanel
        panelRef={panel}
        state={runner}
        idle={idle}
        idleLabel={isExercise && check === "tests" ? "Checks" : undefined}
        onGoToLine={goToLine}
        actions={{
          onRetry: () => (runner.last?.mode === "check" ? checkCode() : run()),
          playgroundUrl: () => playgroundUrl(programFor(code.current)),
          onCopy: () => copy(code.current, "Copied the code."),
        }}
        footer={
          <>
            {checkedButFailedToCompile && (
              <div className="mt-4">
                <p className="mb-2 text-sm text-site-text-secondary">
                  The checks run once the code compiles:
                </p>
                <Checklist rows={testRows} />
              </div>
            )}
            {askExplanation && (
              <form
                className="mt-4 space-y-2 border-t border-site-border pt-4 dark:border-white/8"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveExplanation();
                }}
              >
                <label
                  htmlFor={`${headingId}-explain`}
                  className="block text-sm text-pretty text-site-text"
                >
                  You used the solution, which is fine. In one sentence: what
                  does its key line do?
                </label>
                <textarea
                  id={`${headingId}-explain`}
                  rows={2}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  className={cn(
                    "block w-full resize-y rounded-lg border border-site-border bg-site-bg px-3 py-2 text-base text-site-text sm:text-sm dark:border-white/10",
                    focusRing,
                  )}
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Button
                    type="submit"
                    variant="outline-strong"
                    size="touch-sm"
                    className="max-sm:w-full"
                    disabled={!explanation.trim()}
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="underline"
                    size="inline"
                    onClick={() => setExplainState("skipped")}
                  >
                    Skip
                  </Button>
                  <span className="text-xs text-site-text-tertiary">
                    Kept in this browser only.
                  </span>
                </div>
              </form>
            )}
            {explainState === "saved" && (
              <p className="mt-4 text-sm text-site-text-secondary">
                Saved your explanation in this browser.
              </p>
            )}
            <p className="mt-4 text-xs text-site-text-tertiary">
              Runs on play.rust-lang.org
            </p>
          </>
        }
      />

      {isExercise &&
        check === "stdout" &&
        expected !== undefined &&
        !stdoutChecked && (
          <div className="border-t border-site-border px-4 py-4 sm:px-5 dark:border-white/8">
            <p className={cn(kicker, "text-site-text-tertiary")}>
              Check expects this output
            </p>
            <pre className="lesson-output-pre mt-2 text-site-text">
              {expected}
            </pre>
          </div>
        )}

      {isExercise && (
        <div className="space-y-4 border-t border-site-border px-4 py-4 sm:px-5 dark:border-white/8">
          <HintLadder
            hints={hints}
            open={openHints}
            onOpenNext={openNextHint}
            listRef={hintList}
          />
          {solutionState === "confirm" && (
            <SolutionConfirm
              id={solutionId}
              checks={failedChecks}
              nextHint={
                openHints < hints.length
                  ? { n: openHints + 1, title: hints[openHints].title }
                  : null
              }
              onHint={() => {
                openNextHint();
                setSolutionState("closed");
              }}
              onShow={showSolution}
              onCancel={() => {
                setSolutionState("closed");
                focusSoon(() => showSolutionButton.current?.focus());
              }}
            />
          )}
          {testsOpen && tests !== undefined && (
            <TestsPanel id={testsId} tests={tests} />
          )}
          <div className="flex flex-wrap items-center gap-x-5">
            {solution && !solutionOpen && (
              <Button
                ref={showSolutionButton}
                type="button"
                variant="underline"
                size="inline"
                aria-expanded={solutionState === "confirm"}
                aria-controls={
                  solutionState === "confirm" ? solutionId : undefined
                }
                onClick={() =>
                  solutionState === "confirm"
                    ? setSolutionState("closed")
                    : askSolution()
                }
              >
                Show solution
              </Button>
            )}
            {check === "tests" && tests !== undefined && (
              <Button
                type="button"
                variant="underline"
                size="inline"
                aria-expanded={testsOpen}
                aria-controls={testsOpen ? testsId : undefined}
                onClick={() => setTestsOpen((o) => !o)}
              >
                {testsOpen ? "Hide the tests" : "View the tests"}
              </Button>
            )}
            <StuckMenu actions={stuck} />
          </div>
          {storage !== "ready" && storage !== "loading" && (
            <p className="text-sm text-site-text-secondary">
              {problemMessage(
                storage,
                "This browser isn't letting the page save, so your code and progress last only until you leave.",
              )}
            </p>
          )}
          {failedChecks >= 3 && !solutionOpen && (
            <p className="text-sm text-site-text-secondary">
              Stuck? The solution is there when you want it.
            </p>
          )}
        </div>
      )}

      {isExercise && solutionOpen && solution && solutionDiff && (
        <SolutionPanel
          id={solutionId}
          code={solution}
          diff={solutionDiff}
          onUse={() => {
            replaceCode(solution);
            showNotice("Loaded the solution into the editor.", {
              undo: !!editor.current,
              ms: 10000,
            });
          }}
          onCopy={() => copy(solution, "Copied the solution.")}
        />
      )}

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
