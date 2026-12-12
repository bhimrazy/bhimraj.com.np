import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import { Caption } from "./caption";
import { FIGURES } from "./captions";

/** A name on the left, pointing at a box on the right. */
function Arrow({
  from,
  y,
  dashed,
}: {
  from: number;
  y: number;
  dashed?: boolean;
}) {
  return (
    <g className="stroke-site-text-secondary">
      <line
        x1={from}
        y1={y}
        x2={162}
        y2={y}
        strokeWidth={1.25}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
      <path
        d={`M162 ${y - 4} L168 ${y} L162 ${y + 4} Z`}
        className="fill-site-text-secondary"
        strokeWidth={0}
      />
    </g>
  );
}

function Box({ y, text, freed }: { y: number; text: string; freed?: boolean }) {
  return (
    <g>
      <rect
        x={168}
        y={y}
        width={124}
        height={28}
        rx={4}
        strokeDasharray={freed ? "3 3" : undefined}
        className={cn(
          "fill-site-bg-secondary",
          freed ? "stroke-site-text-tertiary" : "stroke-site-border-hover",
        )}
      />
      <text
        x={230}
        y={y + 18}
        textAnchor="middle"
        fontSize={11}
        className={cn(
          "font-mono",
          freed ? "fill-site-text-tertiary" : "fill-site-text",
        )}
      >
        {text}
      </text>
      {freed && (
        <line
          x1={184}
          y1={y + 14}
          x2={276}
          y2={y + 14}
          strokeWidth={1.25}
          className="stroke-site-text-tertiary"
        />
      )}
    </g>
  );
}

function Panel({
  title,
  text,
  children,
}: {
  title: string;
  /** The panel as a sentence, for screen readers. */
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-2 font-mono text-2xs text-site-text-tertiary">{title}</p>
      <p className="sr-only">{text}</p>
      <svg
        viewBox="0 0 300 150"
        aria-hidden
        className="block h-auto w-full max-w-sm [font-variant-ligatures:none]"
      >
        <text x={8} y={40} fontSize={11} className="fill-site-text font-mono">
          words[1].ids
        </text>
        <text x={8} y={110} fontSize={11} className="fill-site-text font-mono">
          before
        </text>
        <Arrow from={94} y={36} />
        <Box y={22} text="[99, 256]" />
        {children}
      </svg>
    </div>
  );
}

const note = "fill-site-text-secondary font-sans";

/**
 * Lesson 3.5: why Rust refuses to change the table while `before` borrows
 * from it. Static. The right panel draws a state Rust never lets exist.
 */
export function OwnerFigure({
  label = FIGURES.OwnerFigure.label,
  caption = FIGURES.OwnerFigure.caption,
}: {
  /** Only "replace" exists; the prop leaves room for other states. */
  step?: "replace";
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <div className="grid gap-6 sm:grid-cols-2">
        <Panel
          title="Python"
          text="Python: words[1].ids points at the new list [99, 256]. before still points at the old list [99, 97, 116], which stays alive because a name still refers to it."
        >
          <Arrow from={54} y={106} />
          <Box y={92} text="[99, 97, 116]" />
          <text
            x={230}
            y={138}
            textAnchor="middle"
            fontSize={10}
            className={note}
          >
            1 name still refers to it
          </text>
        </Panel>
        <Panel
          title="What Rust refuses"
          text="What Rust refuses: words[1].ids points at the new Vec [99, 256]. merge_all freed the old Vec [99, 97, 116], so before would point at freed memory."
        >
          <Arrow from={54} y={106} dashed />
          <Box y={92} text="[99, 97, 116]" freed />
          <text
            x={230}
            y={138}
            textAnchor="middle"
            fontSize={10}
            className={note}
          >
            freed by merge_all
          </text>
          <text x={8} y={128} fontSize={10} className={note}>
            would point at
          </text>
          <text x={8} y={141} fontSize={10} className={note}>
            freed memory
          </text>
        </Panel>
      </div>
    </Figure>
  );
}
