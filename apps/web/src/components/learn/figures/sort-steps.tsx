import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import { Caption } from "./caption";
import { type Pair, SENTENCE, sortColumns } from "./model";

type Row = { key: string; text: ReactNode; removed?: boolean };

function Column({
  title,
  note,
  rows,
  className,
}: {
  title: ReactNode;
  note: string;
  rows: Row[];
  className?: string;
}) {
  return (
    <li className={cn("min-w-0", className)}>
      <p className="font-mono text-site-text text-xs">{title}</p>
      <p className="mt-0.5 mb-2 text-2xs text-site-text-tertiary">{note}</p>
      <ol className="space-y-0.5 font-mono text-xs">
        {rows.map((r) => (
          <li
            key={r.key}
            className={cn(
              "whitespace-nowrap",
              r.removed
                ? "text-site-text-tertiary line-through decoration-site-text-tertiary"
                : "text-site-text",
            )}
          >
            {r.removed && <span className="sr-only">removed: </span>}
            {r.text}
          </li>
        ))}
      </ol>
    </li>
  );
}

const tuple = ([n, w]: Pair, countClass?: string) => (
  <>
    (<span className={countClass}>{n}</span>, &quot;{w}&quot;)
  </>
);

const key = ([n, w]: Pair) => `${n}-${w}`;

/** Lesson 3's plan as columns: the map, the Vec, then sort, reverse, truncate. */
export function SortSteps({
  text = SENTENCE,
  keep = 5,
  label = "Sort, reverse, truncate",
  caption = "With the count first, sort() orders the tuples by count, then by word. reverse() puts the biggest count first, and truncate keeps the top.",
}: {
  /** Space-separated words, as in the lesson. */
  text?: string;
  keep?: number;
  label?: string;
  caption?: ReactNode;
}) {
  const c = sortColumns(text, keep);
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-5 sm:gap-x-3">
        <Column
          title="counts"
          note="map: one run's order"
          rows={c.map.map(([w, n]) => ({
            key: w,
            text: `"${w}": ${n}`,
          }))}
        />
        <Column
          title="push((n, word))"
          note="a Vec, count first"
          rows={c.vec.map((p) => ({ key: key(p), text: tuple(p) }))}
        />
        <Column
          title=".sort()"
          note="by count, then word"
          rows={c.sorted.map((p) => ({
            key: key(p),
            text: tuple(p, "text-site-accent-text"),
          }))}
        />
        <Column
          title=".reverse()"
          note="biggest first"
          rows={c.reversed.map((p) => ({ key: key(p), text: tuple(p) }))}
        />
        <Column
          title={`.truncate(${keep})`}
          note={`keeps ${Math.min(keep, c.reversed.length)}`}
          rows={c.reversed.map((p, i) => ({
            key: key(p),
            text: tuple(p),
            removed: i >= keep,
          }))}
        />
      </ol>
    </Figure>
  );
}
