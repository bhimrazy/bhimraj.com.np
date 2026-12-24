"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  CheckIcon,
  Cross2Icon,
  CubeIcon,
  MinusIcon,
  PlusIcon,
  RotateCounterClockwiseIcon,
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
  useState,
} from "react";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Bench } from "./bench/bench";
import { LabPanel } from "./lab-panel";
import poster from "./lab-poster.webp";
import { ResistorDialog } from "./resistor-dialog";
import { lab } from "./robotics";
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
  const { finished } = caption;
  const step = lab.steps[caption.step];
  const headline = useRef<HTMLParagraphElement>(null);

  const seen = useRef(caption.step);
  useLayoutEffect(() => {
    if (seen.current === caption.step && !finished) return;
    seen.current = caption.step;
    (finished ? headline : task).current?.focus({ preventScroll: true });
  }, [caption.step, finished, task]);

  return (
    <div className="grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden short:grid-cols-[minmax(15rem,33%)_minmax(0,1fr)] short:grid-rows-[auto_minmax(0,1fr)] tiny:h-auto tiny:grid-rows-[auto_16rem_auto]">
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
        className="light-scheme relative overflow-hidden bg-site-bg-tertiary short:col-start-2 short:row-span-2 short:row-start-1"
      >
        <TaskLine
          line={task}
          text={caption.now}
          hidden={status !== "ready" || finished}
          about={`Lesson ${caption.step + 1} of ${lab.steps.length}. ${step.question} ${step.given}`}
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
        {status === "ready" && (
          <ViewTools
            turned={lesson.turned}
            onTurn={lesson.turn}
            onReset={() => {
              lesson.reset();
              // The button goes away.
              task.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </div>

      <LabPanel
        caption={caption}
        headline={headline}
        task={task}
        onCloseCard={() => bench.current?.cancel()}
        onParts={onParts}
      />
      <ResistorDialog
        open={lesson.topic === "resistor"}
        onClose={lesson.closeTopic}
      />
    </div>
  );
}

const TURNS = [
  { name: "Turn left", by: [-30], icon: RotateCounterClockwiseIcon },
  {
    name: "Turn right",
    by: [30],
    icon: RotateCounterClockwiseIcon,
    flip: true,
  },
  { name: "Closer", by: [0, 1.25], icon: PlusIcon },
  { name: "Further away", by: [0, 0.8], icon: MinusIcon },
] as const;

/** What dragging and pinching do, for a keyboard or a single press. */
function ViewTools({
  turned,
  onTurn,
  onReset,
}: {
  turned: boolean;
  onTurn: (degrees: number, closer?: number) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const tools = useRef<HTMLDivElement>(null);
  // Back to the scene: open, they would cover its labels.
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => {
      if (!tools.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("pointerdown", press);
    return () => removeEventListener("pointerdown", press);
  }, [open]);
  const button =
    "border-site-border-hover bg-site-bg dark:border-site-border-hover";
  return (
    <div ref={tools} className="absolute right-3 bottom-3 z-10 flex gap-1.5">
      {turned && (
        <Button
          variant="outline-strong"
          size="touch"
          className={button}
          onClick={onReset}
        >
          Reset view
        </Button>
      )}
      {open &&
        TURNS.map(({ name, by: [degrees, closer], icon: Icon, ...rest }) => (
          <Button
            key={name}
            variant="outline-strong"
            size="touch"
            aria-label={name}
            title={name}
            className={cn(button, "w-11 px-0")}
            onClick={() => onTurn(degrees, closer)}
          >
            <Icon
              aria-hidden
              className={cn("flip" in rest && "-scale-x-100")}
            />
          </Button>
        ))}
      <Button
        variant="outline-strong"
        size="touch"
        aria-label="Turn the view"
        title="Turn the view"
        aria-expanded={open}
        className={cn(button, "w-11 px-0")}
        onClick={() => setOpen(!open)}
      >
        {open ? <Cross2Icon aria-hidden /> : <CubeIcon aria-hidden />}
      </Button>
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
  // `text` is here so new words draw the eye.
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
        "pointer-events-none absolute top-3 left-1/2 z-10 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-3xl bg-site-text px-4 py-2 text-center text-[15px] leading-snug font-semibold text-balance text-site-bg shadow-lg outline-none",
        (hidden || !text) && "opacity-0",
      )}
    >
      <span className="sr-only">{about}</span>
      {/* Its own status line reads this out. */}
      <span ref={words} aria-hidden className="inline-block">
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
                  "flex h-12 w-full items-center justify-center gap-2 border-b-2 border-transparent px-2 text-sm whitespace-nowrap text-site-text-secondary transition-colors enabled:hover:text-site-text aria-[current]:border-site-accent aria-[current]:font-medium aria-[current]:text-site-text lg:px-3 forced-colors:border-[Canvas] forced-colors:aria-[current]:border-[Highlight] short:px-0",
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
