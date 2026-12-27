/** Where labels go, in pixels. Pure. */
export type Box = { cx: number; cy: number; w: number; h: number };
/** `corner`: a square kept free at the bottom right, for the view's buttons. */
type Room = { W: number; H: number; top: number; corner: number };

const [GAP, EDGE] = [6, 6];
/** Enough for a row of six to settle. */
const PASSES = 24;

/** Keeps every label in the picture and off the others, moving them up or down. */
export function spread(boxes: Box[], { W, H, top, corner }: Room) {
  const keepIn = (q: Box) => {
    q.cx = Math.max(q.w / 2 + EDGE, Math.min(W - q.w / 2 - EDGE, q.cx));
    const under = q.cx + q.w / 2 > W - corner ? corner : EDGE;
    q.cy = Math.max(q.h / 2 + top, Math.min(H - q.h / 2 - under, q.cy));
  };
  boxes.forEach(keepIn);
  for (let pass = 0; pass < PASSES; pass++) {
    let clear = true;
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1)) {
        const over = (a.h + b.h) / 2 + GAP - Math.abs(a.cy - b.cy);
        const beside = Math.abs(a.cx - b.cx) >= (a.w + b.w) / 2 + GAP;
        if (over < 0.5 || beside) continue;
        clear = false;
        const up = a.cy <= b.cy ? 1 : -1;
        a.cy -= (over / 2) * up;
        b.cy += (over / 2) * up;
        keepIn(a);
        keepIn(b);
      }
    if (clear) return;
  }
}

/** Places close together get smaller rings, so none run into each other. */
export const ringSize = (gaps: number[]) =>
  Math.max(5, Math.min(...gaps, 26) / 2 - 3);

type Point = { x: number; y: number };
/** An arrow that bows out to one side and stops short of a ring at its end. */
export function arrow(a: Point, b: Point) {
  const top = [
    (a.x + b.x) / 2 + (b.y - a.y) * -0.4,
    (a.y + b.y) / 2 + (b.x - a.x) * 0.4,
  ];
  const back = Math.hypot(b.x - top[0], b.y - top[1]) || 1;
  const [ux, uy] = [(b.x - top[0]) / back, (b.y - top[1]) / back];
  const [ex, ey] = [b.x - ux * 22, b.y - uy * 22];
  const wing = (k: number) =>
    `L${ex - ux * 9 + uy * 7 * k} ${ey - uy * 9 - ux * 7 * k}`;
  return `M${a.x} ${a.y}Q${top[0]} ${top[1]} ${ex} ${ey}${wing(1)}M${ex} ${ey}${wing(-1)}`;
}
