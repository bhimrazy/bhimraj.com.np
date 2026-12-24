"use client";

import { CheckIcon } from "@radix-ui/react-icons";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { ledCurrent, ledTakes } from "@/lib/lab/circuit";
import {
  bands,
  BODY,
  COLOURS,
  css,
  digits,
  GOLD,
  ohms,
  toOhms,
  zeros,
} from "@/lib/lab/resistor";
import { keepUnits } from "@/lib/lab/units";
import { cn } from "@/lib/utils";
import { kicker } from "./chrome";

type Band = { hex: string; name: string; says?: string };
type Step = { solved: () => void };

const WHAT = ["First digit", "Second digit", "Zeros", "Tolerance"];

/** Reading a resistor's stripes: watch, finish one, paint one, find one. */
export function ResistorLesson({
  heading,
  onDone,
}: {
  /** The step's question, which takes the focus. */
  heading?: RefObject<HTMLHeadingElement | null>;
  onDone?: () => void;
}) {
  const [at, setAt] = useState(0);
  const [solved, setSolved] = useState(false);
  const own = useRef<HTMLHeadingElement>(null);
  const top = heading ?? own;
  const [title, StepBody] = STEPS[at];
  const last = at === STEPS.length - 1;
  const go = (to: number) => {
    setAt(to);
    setSolved(false);
    // The button that was pressed goes away.
    top.current?.focus({ preventScroll: true });
  };
  return (
    <div>
      <p className={cn(kicker, "text-site-text-tertiary")}>
        Step {at + 1} of {STEPS.length}
      </p>
      <h3
        ref={top}
        tabIndex={-1}
        className="mt-1.5 font-display text-xl leading-snug font-semibold text-balance text-site-text outline-none"
      >
        {title}
      </h3>
      <StepBody key={at} solved={() => setSolved(true)} />
      <div className="mt-5 flex h-11 justify-end">
        {solved &&
          (last ? (
            <Button
              variant={onDone ? "accent" : "outline-strong"}
              size="touch"
              onClick={onDone ?? (() => go(0))}
            >
              {onDone ? "Back to the lab" : "Start again"}
            </Button>
          ) : (
            <Button variant="accent" size="touch" onClick={() => go(at + 1)}>
              Next
            </Button>
          ))}
      </div>
    </div>
  );
}

const STEPS: [title: string, body: (step: Step) => ReactNode][] = [
  ["Tap each stripe to read it", Read],
  ["How many zeros does red add?", Finish],
  ["Paint a 470 Ω resistor", Paint],
  ["Which one is 220 Ω?", Find],
];

function Read({ solved }: Step) {
  const [open, setOpen] = useState([false, false, false, false]);
  const all = open.every(Boolean);
  return (
    <>
      <Say>Start at the end away from the gold stripe.</Say>
      <Resistor
        bands={bands(220).map((b, i) => ({
          ...b,
          says: open[i] ? b.says : undefined,
        }))}
        label={(b, i) => `${WHAT[i]}: ${b.name}${open[i] ? `, ${b.says}` : ""}`}
        onTap={(i) => {
          const next = open.with(i, true);
          setOpen(next);
          if (next.every(Boolean)) solved();
        }}
      />
      <Result good={all}>
        {all &&
          "2, then 2, then 1 zero: 220 Ω. Gold means it can be up to 5% more or less."}
      </Result>
    </>
  );
}

function Finish({ solved }: Step) {
  const [guess, setGuess] = useState(0);
  const [a, b, right] = digits(1000);
  const made = toOhms([a, b, guess]);
  return (
    <>
      <Say>
        Brown is 1 and black is 0, so it starts with 10. Each colour's number is
        in the table.
      </Say>
      <Resistor
        bands={bands(1000).map((band, i) => ({
          ...band,
          says: i === 2 ? undefined : band.says,
        }))}
      />
      <Colours />
      <div className="mt-4 flex flex-wrap gap-2">
        {[1, 2, 3].map((n) => (
          <Button
            key={n}
            variant="outline-strong"
            size="touch"
            aria-pressed={guess === n}
            className="aria-pressed:border-site-accent aria-pressed:bg-site-bg-tertiary dark:aria-pressed:border-site-accent"
            onClick={() => {
              setGuess(n);
              if (n === right) solved();
            }}
          >
            {zeros(n)}
          </Button>
        ))}
      </div>
      <Result good={guess === right}>
        {guess > 0 &&
          (guess === right
            ? "Red is 2, so 10 gets 2 zeros: 1,000 Ω, or 1 kΩ."
            : `10 and ${zeros(guess)} would be ${ohms(made)}. Red is 2 in the table.`)}
      </Result>
    </>
  );
}

const GOAL = 470;
function Paint({ solved }: Step) {
  const [paint, setPaint] = useState<(number | null)[]>([null, null, null]);
  const [at, setAt] = useState(0);
  const done = paint.every((d) => d !== null);
  const value = done ? toOhms(paint as [number, number, number]) : null;
  const [last, setLast] = useState<number | null>(null);
  const say = () => {
    if (value === null)
      return last === null
        ? null
        : `${WHAT[last]}: ${COLOURS[paint[last] ?? 0].name}. Now the ${WHAT[at].toLowerCase()}.`;
    if (value === GOAL) return "4, 7 and 1 zero: 470 Ω.";
    const [a, b] = digits(GOAL);
    const off =
      paint[0] === a && paint[1] === b
        ? `The digits are right, but 470 is 47 and ${zeros(1)}.`
        : "470 is 4, then 7, then 1 zero.";
    return `You painted ${ohms(value)}. ${off}`;
  };
  return (
    <>
      <Say>Pick a stripe, then a colour for it.</Say>
      <Resistor
        bands={[
          ...paint.map((d) =>
            d === null
              ? { name: "bare", hex: "transparent" }
              : { name: COLOURS[d].name, hex: css(COLOURS[d].hex) },
          ),
          { name: GOLD.name, hex: css(GOLD.hex) },
        ]}
        label={(b, i) => `${WHAT[i]}: ${b.name}`}
        picked={at}
        onTap={(i) => i < 3 && setAt(i)}
      />
      <Colours
        onPick={(d) => {
          const next = paint.with(at, d);
          setPaint(next);
          setLast(at);
          // On to the next bare stripe.
          const bare = next.indexOf(null);
          if (bare >= 0) setAt(bare);
          else if (toOhms(next as [number, number, number]) === GOAL) solved();
        }}
      />
      <Result good={value === GOAL}>{say()}</Result>
    </>
  );
}

function Find({ solved }: Step) {
  const [pick, setPick] = useState<number | null>(null);
  const say = (value: number) => {
    const mA = ledCurrent(value);
    const current = `${mA < 20 ? mA.toFixed(1) : Math.round(mA)} mA`;
    const takes = ledTakes(mA);
    if (takes === "bright")
      return `Red, red, brown: 220 Ω. From 5 V, the lab's LED gets ${current}.`;
    return `That's ${ohms(value)}. From 5 V, the LED would get ${current}: ${takes === "burns" ? "it burns out" : "too dim"}.`;
  };
  return (
    <>
      <Say>All three start red, red. Only the third stripe differs.</Say>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {[2200, 22, 220].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={pick === value}
            onClick={() => {
              setPick(value);
              if (value === 220) solved();
            }}
            className={cn(
              focusRing,
              "cursor-pointer rounded-lg border border-site-border px-3 py-2 hover:border-site-border-hover aria-pressed:border-site-accent aria-pressed:bg-site-bg-tertiary dark:border-white/10 dark:aria-pressed:border-site-accent",
            )}
          >
            <Drawing
              bands={bands(value)}
              className="mx-auto h-10 max-w-48 sm:h-9"
            />
            <span className="mt-1.5 block text-sm text-site-text-secondary">
              {bands(value)
                .slice(0, 3)
                .map((b) => b.name)
                .join(", ")}
            </span>
          </button>
        ))}
      </div>
      <Result good={pick === 220}>{pick && say(pick)}</Result>
    </>
  );
}

const Say = ({ children }: { children: ReactNode }) => (
  <p className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
    {children}
  </p>
);

/** Keeps its place while empty, so nothing below it moves. */
const Result = ({ good, children }: { good: boolean; children: ReactNode }) => (
  <p
    role="status"
    className="mt-4 flex min-h-12 gap-2 leading-snug text-pretty text-site-text"
  >
    {good && (
      <CheckIcon
        aria-hidden
        className="mt-0.5 size-4.5 shrink-0 text-site-success"
      />
    )}
    {typeof children === "string" ? keepUnits(children) : children}
  </p>
);

/** The bands, as parts of the body's width. The gap marks which end to start from. */
const LEFT = ["left-[10%]", "left-[29%]", "left-[48%]", "left-[79%]"];

function Drawing({ bands, className }: { bands: Band[]; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex w-full items-center forced-color-adjust-none",
        className,
      )}
    >
      <span className="absolute inset-x-0 h-[7%] bg-site-text-tertiary" />
      <span
        style={{ background: css(BODY) }}
        className="absolute inset-x-[13%] inset-y-0 overflow-hidden rounded-[2rem/50%]"
      >
        {bands.map((b, i) => (
          <span
            key={LEFT[i]}
            style={{ background: b.hex }}
            className={cn("absolute inset-y-0 w-[11%]", LEFT[i])}
          />
        ))}
        <span className="absolute inset-0 bg-linear-to-b from-white/30 via-transparent to-black/30" />
      </span>
    </span>
  );
}

/** The big one: each stripe has its colour's name under it, and what it says. */
function Resistor({
  bands,
  label,
  picked,
  onTap,
}: {
  bands: Band[];
  label?: (band: Band, i: number) => string;
  picked?: number;
  onTap?: (i: number) => void;
}) {
  return (
    <div className="mx-auto mt-5 max-w-md">
      <div className="relative">
        <Drawing bands={bands} className="h-20" />
        {onTap && (
          <div className="absolute inset-x-[13%] -inset-y-1.5">
            {bands.map((b, i) => (
              <button
                key={LEFT[i]}
                type="button"
                aria-label={label?.(b, i)}
                aria-pressed={
                  picked === undefined ? b.says !== undefined : picked === i
                }
                disabled={picked !== undefined && i === 3}
                onClick={() => onTap(i)}
                className={cn(
                  focusRing,
                  "absolute inset-y-0 w-[11%] cursor-pointer rounded-md after:absolute after:-inset-x-2 after:-inset-y-1 enabled:hover:inset-ring-2 enabled:hover:inset-ring-site-text disabled:cursor-default",
                  LEFT[i],
                )}
              />
            ))}
          </div>
        )}
      </div>
      <div className="relative mx-[13%] mt-2.5 h-10 text-center text-sm leading-tight">
        {bands.map((b, i) => (
          <p
            key={LEFT[i]}
            className={cn("absolute w-[11%] text-site-text-secondary", LEFT[i])}
          >
            <span className="relative left-1/2 inline-block -translate-x-1/2 whitespace-nowrap">
              <span
                className={cn(
                  picked === i &&
                    "font-semibold text-site-text underline decoration-site-accent decoration-2 underline-offset-4",
                )}
              >
                {b.name}
              </span>
              <span className="block font-semibold text-site-text">
                {b.says}
              </span>
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

/** Which colour is which number; with `onPick`, a paint box. */
function Colours({ onPick }: { onPick?: (digit: number) => void }) {
  const cell =
    "flex min-h-11 w-full items-center gap-1.5 rounded-md px-1 text-left text-sm whitespace-nowrap text-site-text";
  return (
    <ol className="mt-4 grid grid-cols-3 sm:grid-cols-5">
      {COLOURS.map(({ name, hex }, digit) => {
        const words = (
          <>
            <span
              aria-hidden
              style={{ background: css(hex) }}
              className="size-5.5 shrink-0 rounded-sm border border-site-border forced-color-adjust-none dark:border-white/20"
            />
            <span>
              <span className="font-semibold">{digit}</span> {name}
            </span>
          </>
        );
        return (
          <li key={name}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(digit)}
                className={cn(
                  cell,
                  focusRing,
                  "cursor-pointer hover:bg-site-bg-secondary",
                )}
              >
                {words}
              </button>
            ) : (
              <span className={cn(cell, "min-h-8")}>{words}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
