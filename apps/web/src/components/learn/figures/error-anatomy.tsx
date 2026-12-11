import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import { Caption } from "./caption";
import {
  E0384_OUTPUT,
  errorHeadline,
  errorLocation,
  errorParts,
} from "./error-parts";

const parts = errorParts(E0384_OUTPUT);
const { code } = errorHeadline(E0384_OUTPUT);
const where = errorLocation(E0384_OUTPUT);

const NOTES: Record<1 | 2 | 3 | 4, ReactNode> = {
  1: (
    <>
      <code>{code}</code> is the error code. The message names the rule you
      broke.
    </>
  ),
  2: (
    <>
      Line {where.line}, column {where.column} of <code>{where.file}</code>.
    </>
  ),
  3: (
    <>
      <code>^^^</code> marks the code that broke the rule. <code>---</code>{" "}
      marks code that is part of the story.
    </>
  ),
  4: (
    <>
      A fix. <code>+++</code> marks the text to add.
    </>
  ),
};

/** Hovering a part's note tints its lines; literal classes so Tailwind sees them. */
const TINT = {
  1: "group-has-[[data-part='1']:hover]/anatomy:bg-site-accent-subtle",
  2: "group-has-[[data-part='2']:hover]/anatomy:bg-site-accent-subtle",
  3: "group-has-[[data-part='3']:hover]/anatomy:bg-site-accent-subtle",
  4: "group-has-[[data-part='4']:hover]/anatomy:bg-site-accent-subtle",
} as const;

function Marker({ n }: { n: number }) {
  return (
    <span
      aria-hidden
      className="flex size-5 shrink-0 items-center justify-center rounded-full border border-site-accent font-medium font-mono text-3xs text-site-accent-text"
    >
      {n}
    </span>
  );
}

function Note({ n, name }: { n: 1 | 2 | 3 | 4; name: string }) {
  return (
    <>
      <span className="font-medium text-site-text">{name}.</span>{" "}
      <span className="text-site-text-secondary">{NOTES[n]}</span>
    </>
  );
}

/** Lesson 1's real E0384 output with its parts numbered and named. */
export function ErrorAnatomy({
  label = "Anatomy of a compiler error",
  caption = "The first three parts are in every error; the suggestion appears when the compiler has one. Read it from the top.",
}: {
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <div className="group/anatomy text-sm leading-relaxed [&_code]:whitespace-nowrap [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-site-text [&_code]:[font-variant-ligatures:none]">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="grid min-w-max grid-cols-[1.25rem_max-content] gap-x-3 md:min-w-0 md:grid-cols-[1.25rem_minmax(0,1fr)_11rem]">
            {parts.map((part, i) => (
              <div
                key={part.n}
                className={cn(
                  "col-span-full grid grid-cols-subgrid",
                  i > 0 && "mt-1",
                )}
              >
                <div className="pt-1">
                  <Marker n={part.n} />
                </div>
                <pre
                  className={cn(
                    "m-0 rounded-md px-2 py-1 font-mono text-site-text text-xs leading-[1.7] transition-colors [font-variant-ligatures:none] motion-reduce:transition-none md:text-2xs",
                    TINT[part.n],
                  )}
                >
                  {part.lines.join("\n")}
                </pre>
                <p
                  aria-hidden
                  data-part={part.n}
                  className="hidden cursor-default self-start rounded-md px-2 py-1 text-xs leading-relaxed hover:bg-site-accent-subtle md:block"
                >
                  <Note n={part.n} name={part.name} />
                </p>
              </div>
            ))}
          </div>
        </div>
        <ol className="mt-5 space-y-2 border-site-border border-t pt-4 md:sr-only md:mt-0 md:border-0 md:pt-0">
          {parts.map((part) => (
            <li key={part.n} className="flex gap-3 text-sm">
              <Marker n={part.n} />
              <span>
                <Note n={part.n} name={part.name} />
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Figure>
  );
}
