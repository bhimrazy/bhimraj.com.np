import { cn } from "@/lib/utils";

/** What a part is, in a card beside it. Facts, never instructions. */
export type Card = {
  title: string;
  does: string;
  /** About this very one. */
  detail?: string;
  /** A resistor's stripes: each colour, and what it says. */
  stripes?: { hex: string; name: string; says: string }[];
  /** One thing to do with it. */
  act?: { text: string; run: () => void };
  /** Where to read more. */
  more?: { text: string; run: () => void };
};

const focus =
  "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent";

const make = (name: string, className: string, text = "") => {
  const el = document.createElement(name);
  el.className = className;
  el.textContent = text;
  return el;
};

export function cardElement(card: Card, close: () => void) {
  const el = make(
    "div",
    "pointer-events-auto absolute top-0 left-0 z-10 w-66 max-w-[calc(100%-0.75rem)] rounded-xl border border-site-border-hover bg-site-bg p-3.5 text-sm leading-snug text-pretty shadow-lg dark:border-white/25",
  );
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", card.title);
  const cross = make(
    "button",
    cn(
      focus,
      "absolute top-0 right-0 size-11 rounded-xl text-lg leading-none text-site-text-secondary hover:text-site-text",
    ),
    "×",
  );
  cross.setAttribute("aria-label", "Close");
  cross.addEventListener("click", close);
  el.append(
    make(
      "p",
      "pr-8 font-display text-base font-semibold text-site-text",
      card.title,
    ),
    make("p", "mt-1 text-site-text", card.does),
  );
  if (card.stripes) {
    const row = make("div", "mt-2.5 grid grid-cols-4 gap-1 text-xs");
    for (const { hex, name, says } of card.stripes) {
      const cell = make("p", "text-site-text-secondary");
      const paint = make(
        "span",
        "mb-1 block h-5 rounded-sm border border-site-border forced-color-adjust-none dark:border-white/20",
      );
      paint.style.background = hex;
      cell.append(paint, make("span", "block", name), " ");
      cell.append(make("span", "block font-medium text-site-text", says));
      row.append(cell);
    }
    el.append(row);
  }
  if (card.detail)
    el.append(make("p", "mt-2 text-site-text-secondary", card.detail));
  const { act, more } = card;
  if (act) {
    const button = make(
      "button",
      cn(
        focus,
        "mt-3 mr-3 h-11 rounded-lg border border-site-border-hover px-3 font-medium text-site-text hover:border-site-text dark:border-white/25",
      ),
      act.text,
    );
    button.addEventListener("click", act.run);
    el.append(button);
  }
  if (more) {
    const button = make(
      "button",
      cn(
        focus,
        "mt-1.5 -mb-2.5 min-h-11 rounded-sm font-medium text-site-accent-text underline-offset-4 hover:underline",
      ),
      more.text,
    );
    button.addEventListener("click", more.run);
    el.append(button);
  }
  el.append(cross);
  return el;
}

/** The words of a card, to be read out. */
export const cardText = ({ title, does, stripes = [], detail }: Card) =>
  [
    `${title}.`,
    does,
    ...(stripes.length
      ? [`Stripes: ${stripes.map((s) => `${s.name} ${s.says}`).join(", ")}.`]
      : []),
    detail,
  ]
    .filter(Boolean)
    .join(" ");

/** Middle and size, in pixels. */
export type Box = { cx: number; cy: number; w: number; h: number };
const overlap = (a: Box, b: Box) =>
  Math.max(0, (a.w + b.w) / 2 - Math.abs(a.cx - b.cx)) *
  Math.max(0, (a.h + b.h) / 2 - Math.abs(a.cy - b.cy));

/** Places to try, as parts of the room across and down. */
const GRID = [0, 0.2, 0.4, 0.6, 0.8, 1].flatMap((x) =>
  [0, 0.25, 0.5, 0.75, 1].map((y) => [x, y]),
);

/**
 * The spot where a card hides least of `clear`, and near its part. `last` is
 * the spot it has now, kept unless another is clearly better.
 */
export function cardSpot(
  size: { w: number; h: number },
  part: { x: number; y: number },
  room: { W: number; H: number; top: number },
  clear: Box[],
  last: number,
  /** About how big the part is on the screen. */
  about: number,
) {
  const { w, h } = size;
  const { W, H, top } = room;
  const edge = 6;
  const within = (n: number, least: number, most: number) =>
    Math.max(least, Math.min(most, n));
  const [gapX, gapY] = [w / 2 + 34, h / 2 + 34];
  const spots = [
    [part.x + gapX, part.y],
    [part.x - gapX, part.y],
    [part.x, part.y - gapY],
    [part.x, part.y + gapY],
    ...GRID.map(([x, y]) => [x * W, top + y * (H - top)]),
  ].map(([x, y]) => ({
    w,
    h,
    cx: within(x, w / 2 + edge, W - w / 2 - edge),
    cy: within(y, h / 2 + top, H - h / 2 - edge),
  }));
  const self = { cx: part.x, cy: part.y, w: about, h: about };
  const cost = spots.map(
    (at, i) =>
      overlap(at, self) * 3 +
      clear.reduce((sum, b) => sum + overlap(at, b), 0) +
      Math.hypot(at.cx - part.x, at.cy - part.y) * 4 -
      (i === last ? 600 : 0),
  );
  const spot = cost.indexOf(Math.min(...cost));
  return { spot, cx: spots[spot].cx, cy: spots[spot].cy };
}
