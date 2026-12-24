"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  CheckIcon,
  Cross2Icon,
  CrossCircledIcon,
  SpeakerLoudIcon,
  SpeakerOffIcon,
} from "@radix-ui/react-icons";
import Image from "next/image";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { keepUnits } from "@/lib/lab/units";
import { cn } from "@/lib/utils";
import type { Act, Bench, Said } from "./bench/bench";
import { kicker } from "./chrome";
import poster from "./lab-poster.webp";
import { ResistorDialog } from "./resistor-dialog";
import { lab, recap } from "./robotics";
import { useBench } from "./use-bench";

/**
 * The lab, over the whole window: a drag in the scene can't scroll the page
 * behind it, and a phone gives it every pixel.
 */
export function LabDialog({
  open,
  first,
  done,
  onClose,
  onParts,
}: {
  open: boolean;
  first: number;
  done: boolean[];
  onClose: () => void;
  /** Closes onto the page's parts list. */
  onParts: () => void;
}) {
  const bench = useRef<Bench | null>(null);
  const task = useRef<HTMLParagraphElement>(null);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(_, details) => {
        // Escape first puts back what was picked up.
        if (details.reason === "escape-key" && bench.current?.cancel())
          return details.cancel();
        onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Popup
          initialFocus={task}
          data-full-window
          className="fixed inset-0 z-100 touch-manipulation overflow-y-auto overscroll-contain bg-site-bg text-site-text outline-none"
        >
          <Lab
            bench={bench}
            task={task}
            first={first}
            done={done}
            onParts={onParts}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Lab({
  bench,
  task,
  first,
  done,
  onParts,
}: {
  bench: RefObject<Bench | null>;
  task: RefObject<HTMLParagraphElement | null>;
  first: number;
  done: boolean[];
  onParts: () => void;
}) {
  const lesson = useBench({ first, bench, task });
  const { status, caption } = lesson;
  const { now, said, finished } = caption;
  const step = lab.steps[caption.step];
  const title = useRef<HTMLHeadingElement>(null);

  const seen = useRef(caption.step);
  useLayoutEffect(() => {
    if (seen.current === caption.step && !finished) return;
    seen.current = caption.step;
    (finished ? title : task).current?.focus({ preventScroll: true });
  }, [caption.step, finished, task]);

  return (
    <div className="grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden short:grid-cols-[minmax(17rem,36%)_minmax(0,1fr)] short:grid-rows-[auto_minmax(0,1fr)] tiny:h-auto tiny:grid-rows-[auto_16rem_auto]">
      <Rail
        at={caption.step}
        done={done}
        ready={status === "ready"}
        onGo={lesson.go}
        sound={lesson.sound}
        onSound={lesson.toggleSound}
      />

      <div
        ref={lesson.scene}
        className="relative overflow-hidden bg-site-bg-tertiary short:col-start-2 short:row-span-2 short:row-start-1"
      >
        <TaskLine
          line={task}
          text={now}
          hidden={status !== "ready" || finished}
          about={`Lesson ${caption.step + 1} of ${lab.steps.length}. ${step.question}`}
        />
        <div
          ref={lesson.labels}
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <svg
            ref={lesson.lines}
            aria-hidden
            className="absolute inset-0 size-full"
          />
        </div>
        {status !== "ready" && (
          <Cover>
            {status === "loading" && <p role="status">Loading the lab…</p>}
            {status === "failed" && (
              <>
                <p role="alert">
                  The lab didn't load. Check your connection and try again.
                </p>
                <Button variant="accent" size="touch" onClick={lesson.retry}>
                  Try again
                </Button>
              </>
            )}
            {status === "unsupported" && (
              <p role="alert">
                This browser can't draw the lab: WebGL is switched off. Try
                another browser, or close this and read what each lesson shows.
              </p>
            )}
          </Cover>
        )}
        {status === "ready" && lesson.turned && (
          <Button
            variant="outline-strong"
            size="touch"
            className="absolute right-3 bottom-3 z-10 bg-site-bg"
            onClick={() => {
              lesson.reset();
              // The button goes away.
              task.current?.focus({ preventScroll: true });
            }}
          >
            Reset view
          </Button>
        )}
      </div>

      <section
        aria-label="This lesson"
        className="flex h-66 flex-col gap-3 overflow-y-auto overscroll-contain border-t border-site-border px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] lg:grid lg:h-auto lg:min-h-43 lg:grid-cols-[minmax(18rem,26rem)_minmax(0,34rem)_minmax(max-content,1fr)] lg:gap-x-10 lg:px-6 lg:py-5 short:flex short:h-auto short:min-h-0 short:border-t-0 short:border-r short:py-3 short:pr-4 short:pl-[max(1rem,env(safe-area-inset-left))] tiny:h-auto"
      >
        <div>
          <p
            className={cn(
              kicker,
              "mb-1.5 text-site-text-tertiary lg:hidden short:block",
            )}
          >
            Lesson {caption.step + 1} of {lab.steps.length} · {step.name}
          </p>
          <Dialog.Title
            ref={title}
            tabIndex={-1}
            className="font-display text-xl leading-tight font-semibold tracking-tight text-balance outline-none lg:text-2xl short:text-lg"
          >
            {finished ? recap.title : step.question}
          </Dialog.Title>
          {/* On a phone there is room for this or the result, not both. */}
          <p
            className={cn(
              "mt-1.5 leading-snug text-pretty text-site-text-secondary",
              said && "max-lg:hidden short:hidden",
            )}
          >
            {keepUnits(finished ? recap.given : step.given)}
          </p>
        </div>
        <div className="empty:hidden lg:empty:block">
          {finished ? (
            // The next thing to do matters more than the summary on a phone.
            <div className="max-lg:hidden short:hidden">
              <Result said={{ tone: "ok", ...recap.learned }} />
            </div>
          ) : (
            said && (
              <Result
                said={said}
                care={
                  said.tone === "ok" && caption.onward ? step.care : undefined
                }
              />
            )
          )}
        </div>
        {/* Read out as they change: first what happened, then what to do. */}
        <div className="sr-only">
          <p role="status">
            {said && !finished && `${said.head}. ${said.body}`}
          </p>
          <p role="status">{!finished && now}</p>
        </div>
        {/* By lesson: a new one starts on its task, not on its buttons. */}
        <Acts key={caption.step} acts={caption.acts} fallback={task}>
          {finished ? (
            <Button
              variant="accent"
              size="touch"
              className={act}
              onClick={onParts}
            >
              See the parts list
            </Button>
          ) : (
            caption.onward && (
              <Button
                variant="accent"
                size="touch"
                className={act}
                onClick={caption.onward}
              >
                {caption.step + 1 < lab.steps.length
                  ? `Next: ${lab.steps[caption.step + 1].name}`
                  : "Finish course"}
              </Button>
            )
          )}
        </Acts>
      </section>
      <ResistorDialog
        open={lesson.topic === "resistor"}
        onClose={lesson.closeTopic}
      />
    </div>
  );
}

/** Over the scene, where the learner is looking: the one thing to do next. */
function TaskLine({
  line,
  text,
  about,
  hidden,
}: {
  line: RefObject<HTMLParagraphElement | null>;
  text: string;
  /** Said first when a lesson starts and this takes the focus. */
  about: string;
  hidden: boolean;
}) {
  const words = useRef<HTMLSpanElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: new words draw the eye.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    words.current?.animate(
      [
        { opacity: 0, translate: "0 6px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 240, easing: "ease-out" },
    );
  }, [text]);
  return (
    <p
      ref={line}
      tabIndex={-1}
      className={cn(
        "pointer-events-none absolute top-3 left-1/2 z-10 max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-full bg-site-text px-4 py-2 text-[15px] leading-snug font-semibold whitespace-nowrap text-site-bg shadow-lg outline-none",
        (hidden || !text) && "opacity-0",
      )}
    >
      <span className="sr-only">{about} </span>
      <span ref={words} className="inline-block">
        {text}
      </span>
    </p>
  );
}

function Rail({
  at,
  done,
  ready,
  onGo,
  sound,
  onSound,
}: {
  at: number;
  done: boolean[];
  ready: boolean;
  onGo: (step: number) => void;
  sound: boolean;
  onSound: () => void;
}) {
  return (
    <div className="flex items-center gap-2 px-2 pt-[env(safe-area-inset-top)] lg:pr-4 lg:pl-3 short:border-r short:border-site-border short:pl-[max(0.5rem,env(safe-area-inset-left))]">
      <nav aria-label="Lessons" className="min-w-0 flex-1">
        <ol className="flex lg:gap-1">
          {lab.steps.map(({ id, name }, i) => (
            <li key={id} className="flex-1 lg:flex-none">
              <button
                type="button"
                disabled={!ready}
                aria-current={i === at ? "step" : undefined}
                aria-label={`Lesson ${i + 1}: ${name}${done[i] ? ", done" : ""}`}
                onClick={() => onGo(i)}
                className={cn(
                  "flex h-12 w-full items-center justify-center gap-2 border-b-2 border-transparent px-2 text-sm whitespace-nowrap text-site-text-secondary transition-colors enabled:hover:text-site-text aria-[current]:border-site-accent aria-[current]:font-medium aria-[current]:text-site-text lg:px-3 forced-colors:border-[Canvas] forced-colors:aria-[current]:border-[Highlight]",
                  focusRing,
                  "focus-visible:-outline-offset-2",
                )}
              >
                <span className="flex size-4 items-center justify-center font-mono text-xs">
                  {done[i] ? (
                    <CheckIcon aria-hidden className="text-site-success" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="hidden lg:inline short:hidden">{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <Button
        variant="muted"
        size="touch"
        aria-label="Sound"
        aria-pressed={sound}
        title={sound ? "Sound is on" : "Sound is off"}
        className="w-11 px-0"
        onClick={onSound}
      >
        {sound ? (
          <SpeakerLoudIcon aria-hidden />
        ) : (
          <SpeakerOffIcon aria-hidden />
        )}
      </Button>
      <Dialog.Close
        render={
          <Button
            variant="muted"
            size="touch"
            className="max-lg:w-11 max-lg:px-0 short:w-11 short:px-0"
          />
        }
      >
        <Cross2Icon aria-hidden />
        <span className="max-lg:sr-only short:sr-only">Close</span>
      </Dialog.Close>
    </div>
  );
}

/** Stands in for the scene until it can be shown. */
function Cover({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0">
      <Image
        src={poster}
        alt=""
        fill
        className="scale-105 object-cover blur-md"
      />
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <div className="flex max-w-sm flex-col items-center gap-4 rounded-xl border border-site-border bg-site-bg px-5 py-4 text-center text-pretty">
          {children}
        </div>
      </div>
    </div>
  );
}

const TONES = {
  plain: null,
  ok: <CheckIcon aria-hidden className="size-4.5 text-site-success" />,
  bad: <CrossCircledIcon aria-hidden className="size-4.5 text-site-danger" />,
};

function Result({ said, care }: { said: Said; care?: string }) {
  return (
    <>
      <p className="flex gap-2 leading-snug font-semibold text-site-text">
        {TONES[said.tone] && (
          <span className="flex h-lh shrink-0 items-center">
            {TONES[said.tone]}
          </span>
        )}
        {keepUnits(said.head)}
      </p>
      <p className="mt-1 leading-snug text-pretty text-site-text-secondary">
        {keepUnits(said.body)}
      </p>
      {care && (
        <p className="mt-1.5 text-sm leading-snug text-pretty text-site-text-secondary">
          <span className="font-medium text-site-text">With real parts:</span>{" "}
          {care}
        </p>
      )}
    </>
  );
}

const act = "flex-1 whitespace-nowrap max-lg:px-2 lg:flex-none";

/**
 * The lesson's buttons. When the one in focus goes away, focus waits on
 * `fallback` and goes to the next button to appear, so the keyboard keeps its
 * place.
 */
function Acts({
  acts,
  fallback,
  children,
}: {
  acts: Act[];
  fallback: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const row = useRef<HTMLFieldSetElement>(null);
  const inside = useRef(false);
  const waiting = useRef(false);
  useLayoutEffect(() => {
    const now = document.activeElement;
    const buttons = row.current?.querySelectorAll("button") ?? [];
    if (inside.current && !row.current?.contains(now)) {
      inside.current = false;
      waiting.current = buttons.length === 0;
      const next = buttons[buttons.length - 1] ?? fallback.current;
      next?.focus({ preventScroll: true });
    } else if (waiting.current && buttons.length > 0) {
      waiting.current = false;
      if (now === fallback.current) buttons[0].focus({ preventScroll: true });
    }
  });
  return (
    <fieldset
      ref={row}
      aria-label="What to do"
      onFocus={() => {
        inside.current = true;
      }}
      onBlur={(e) => {
        // Moved on by the learner, not taken away.
        if (e.relatedTarget && e.target.isConnected) inside.current = false;
      }}
      className="mt-auto flex min-w-0 flex-wrap gap-2.5 empty:hidden lg:my-auto lg:justify-end lg:empty:block"
    >
      {acts.map(({ text, run }, i) => (
        <Button
          // Kept by place, so a button whose words change keeps the focus.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above.
          key={i}
          variant="outline-strong"
          size="touch"
          className={act}
          onClick={run}
        >
          {text}
        </Button>
      ))}
      {children}
    </fieldset>
  );
}
