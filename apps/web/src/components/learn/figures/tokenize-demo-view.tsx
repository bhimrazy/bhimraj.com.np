"use client";

import { useState } from "react";
import { ControlBar, Segmented } from "@/components/mdx/controls";
import { Narration } from "@/components/mdx/figure";
import type { TokenView } from "./model";

type Mode = "words" | "bpe";

const OPTIONS = [
  { value: "bpe", label: "BPE pieces" },
  { value: "words", label: "Whole words" },
] as const;

/** Spaces drawn as ␣ so a space token shows; read out as "space". */
function Piece({ text }: { text: string }) {
  return text.split(/( )/).map((part, i) =>
    part === " " ? (
      // eslint-disable-next-line react/no-array-index-key -- parts are positional.
      <span key={i}>
        <span aria-hidden>␣</span>
        <span className="sr-only">space</span>
      </span>
    ) : (
      part
    ),
  );
}

function Pieces({
  view,
  live,
  note,
  ids,
}: {
  view: TokenView;
  live: boolean;
  note: boolean;
  ids: boolean;
}) {
  return (
    <div>
      <ol
        aria-label={`${view.pieces.length} pieces with their ids`}
        className="mt-4 flex flex-wrap gap-1"
      >
        {view.pieces.map((p, i) => (
          <li
            // eslint-disable-next-line react/no-array-index-key -- pieces repeat; position is the identity.
            key={i}
            className="flex min-w-7 flex-col items-center rounded-md border border-site-border bg-site-bg-secondary px-1.5 pt-1 pb-0.5"
          >
            <span className="font-mono text-xs whitespace-pre text-site-text">
              <Piece text={p.text} />
            </span>
            <span className="font-mono text-3xs text-site-text-tertiary tabular-nums">
              <span className="sr-only">id </span>
              {p.id}
            </span>
          </li>
        ))}
      </ol>
      {ids && (
        <p className="mt-3 font-mono text-xs leading-relaxed text-site-text-secondary">
          <span className="text-site-text-tertiary">ids </span>[
          {view.pieces.map((p) => p.id).join(", ")}]
        </p>
      )}
      {note && <Narration live={live}>{view.note}</Narration>}
    </div>
  );
}

/** Server frame: the BPE view, the one the course builds towards. */
export function TokenizeDemoView({
  text,
  views,
  note = true,
  ids = true,
}: {
  text: string;
  views: Record<Mode, TokenView>;
  /** The sentence under the ids that explains the view; off where the card is small. */
  note?: boolean;
  /** The ids as one list; each piece shows its own id either way. */
  ids?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("bpe");
  const view = views[mode];

  return (
    <div className="[font-variant-ligatures:none]">
      <p className="font-mono text-sm text-site-text">&quot;{text}&quot;</p>
      {/* Controls above the views, so switching never moves them. */}
      <ControlBar className="mt-3">
        <Segmented
          label="Split the text into"
          value={mode}
          options={OPTIONS}
          onChange={setMode}
          // 34px tall options, for touch.
          className="max-sm:h-10"
        />
      </ControlBar>
      {/* The other view sits invisibly in the same cell, so the card keeps one height. */}
      <div className="grid *:col-start-1 *:row-start-1">
        <Pieces view={view} live note={note} ids={ids} />
        <div aria-hidden className="invisible">
          <Pieces
            view={views[mode === "bpe" ? "words" : "bpe"]}
            live={false}
            note={note}
            ids={ids}
          />
        </div>
      </div>
    </div>
  );
}
