/** Quiet seconds before a hint. */
const WAIT = 5;

const HOP = [
  { translate: "0 0" },
  { translate: "0 -7px", easing: "ease-in" },
  { translate: "0 0" },
];
const GLOW = [1, 2].map(() => ({
  boxShadow: "0 0 0 3px var(--color-site-accent)",
}));

/**
 * When the learner pauses, everything the task names moves once. All of it,
 * so it never gives away which one is right.
 */
export function createNod({
  find,
  calm,
  signal,
}: {
  find: (ids: string[]) => Element[];
  /** Reduced motion: lights up in place. */
  calm: boolean;
  signal: AbortSignal;
}) {
  let timer = 0;
  let ids: string[] = [];
  const nod = () => {
    for (const el of find(ids))
      el.animate(
        calm ? GLOW : HOP,
        calm ? 1800 : { duration: 420, iterations: 2 },
      );
  };
  const wait = () => {
    clearTimeout(timer);
    if (ids.length > 0) timer = window.setTimeout(nod, WAIT * 1000);
  };
  for (const act of ["pointerdown", "keydown"])
    addEventListener(act, wait, { capture: true, signal });
  signal.addEventListener("abort", () => clearTimeout(timer));
  return (next: string[]) => {
    ids = next;
    wait();
  };
}
