import * as THREE from "three";
import { cn } from "@/lib/utils";
import type { Card } from "./card";
import { arrow, ringSize, spread } from "./layout";
import { createNod } from "./nod";
import type { Sound } from "./sound";

/**
 * Labels over the scene, and the parts you can pick up, switch or read about
 * with them. Each label is a real button, so the same act works by dragging,
 * by tapping the part, and from the keyboard.
 */
type Offset = [x: number, y: number];
type Label = {
  id: string;
  text: string;
  /** Read out in place of the text, when that is cut short to fit. */
  name?: string;
  at: () => THREE.Vector3;
  /** Pixels from there to the label. */
  off?: Offset | (() => Offset);
  dot?: string;
};
export type Item = Label & {
  body: () => THREE.Object3D;
  /** Where it is now, read out after its name. */
  where: () => string;
  /** The place it is in, if any. */
  inside?: () => string | null;
  /** Height of the plane it moves on. */
  high: number;
  /** Places it may go now; any of them if left out. */
  fits?: () => string[];
  /** Let go anywhere on a part, by the part's id: the place that means, or what to say when it can't join there. */
  onto?: Record<string, { place: string } | { why: string }>;
  /** Shown in the panel while it is held by a tap. */
  card?: Card;
  carry: (to: THREE.Vector3) => void;
  /** `place` is null when let go over nothing. */
  drop: (place: string | null) => void;
};
/** Its ring shows while something that fits it is held, or while `open` says so. */
type Place = Omit<Label, "text"> & {
  text: string | (() => string);
  open?: () => boolean;
};
/** Tapping the part does the same as its label. */
type Body = {
  body?: () => THREE.Object3D;
  /** How far along a ray it is, for parts joined into one mesh. */
  hit?: (ray: THREE.Ray) => number | null;
};
/** A switch or a plug: its label says what pressing it does. */
export type Control = Omit<Label, "text" | "name"> &
  Body & {
    text: () => string;
    /** Read out in place of the text, and starts with it. */
    name?: () => string;
    /** It is what the circuit is waiting for. */
    ready?: () => boolean;
    press: () => void;
    /** A plug can also be dragged home. */
    pull?: {
      high: number;
      carry: (to: THREE.Vector3) => void;
      drop: () => void;
      /** Back to where it was picked up. */
      cancel: () => void;
    };
  };
/** A part's name; tapping it, or the part, shows its card. */
export type Tag = Label &
  Body & {
    card: () => Card;
    /**
     * `big`: reading about parts is the task. `quiet`: the task doesn't need
     * it, so its name shows only when it is pointed at or tapped.
     */
    tone?: "big" | "quiet";
    opened?: (open: boolean) => void;
  };
/** Words that aren't a control. */
type Note = Omit<Label, "text"> & {
  text: string | (() => string);
  bad?: () => boolean;
};

const chip =
  "pointer-events-auto absolute top-0 left-0 inline-flex min-h-8 touch-none items-center gap-1.5 rounded-lg border border-site-border-hover bg-site-bg px-2.5 text-sm font-medium whitespace-nowrap text-site-text select-none low:min-h-7 low:px-2 low:text-xs";
const button =
  "cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-2 hover:border-site-text data-over:border-site-text data-fault:border-site-danger focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-site-accent focus-visible:ring-6 focus-visible:ring-site-bg aria-pressed:border-site-text aria-pressed:bg-site-bg-tertiary aria-pressed:inset-ring aria-pressed:inset-ring-site-text aria-expanded:border-site-text aria-expanded:inset-ring aria-expanded:inset-ring-site-text forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]";
const styles = {
  item: cn(chip, button, "cursor-grab"),
  place: cn(
    chip,
    button,
    "border-dashed border-site-accent data-near:border-solid data-near:bg-site-bg-tertiary",
  ),
  control: cn(
    chip,
    button,
    "min-h-9 px-3 data-ready:border-site-accent data-ready:bg-site-accent data-ready:font-semibold data-ready:text-site-on-accent low:min-h-8 low:px-2.5",
  ),
  part: cn(chip, button),
  tag: cn(
    chip,
    button,
    "min-h-6 rounded-md border-transparent px-1.5 text-xs text-site-text-secondary low:min-h-5 low:px-1",
  ),
  note: cn(chip, "pointer-events-none data-bad:border-site-danger"),
};
/** Six dots: this one can be carried. */
const grip =
  "h-3 w-1.75 forced-color-adjust-none bg-[radial-gradient(circle,var(--color-site-text-tertiary)_1.1px,transparent_1.5px)] bg-size-[3.5px_4px]";
/** A name that shows only while its part is pointed at, focused or read about. */
const unseen =
  "pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100 data-over:pointer-events-auto data-over:opacity-100 aria-expanded:pointer-events-auto aria-expanded:opacity-100";
const cell =
  "size-4.5 rounded-sm border border-site-text bg-[color-mix(in_srgb,black_calc(var(--dark)*100%),white)] forced-color-adjust-none";
/** Amber on black, in both themes: it has to show on wood, paper and dark parts. */
const RING = [
  "fill-none stroke-black/85 stroke-7",
  "fill-none stroke-amber-400 stroke-3",
];
/** From a label to its part: dark on light, to show on dark parts too. */
const LINE = ["stroke-site-bg/90 stroke-4", "stroke-site-text stroke-[1.5]"];
const DOT = ["fill-site-bg/90", "fill-site-text"];

type Live = {
  kind: keyof typeof styles;
  label: Label;
  el: HTMLElement;
  text: Text;
  /** Its words, where they can change. */
  words?: () => string;
  bad?: () => boolean;
  open?: () => boolean;
  /** What each of a readout's squares shows, 0 to 1. */
  cells?: { squares: HTMLElement[]; read: () => number[] };
  line: SVGGElement;
  /** Marks the spot itself: a point, or a place's ring. */
  dot: SVGGElement;
  control?: Control;
  body?: Body;
  quiet?: boolean;
};

const svg = <K extends "line" | "circle" | "g" | "path">(
  name: K,
  className = "",
) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  el.setAttribute("class", className);
  return el;
};

/** How close to a place, in pixels, counts as on it: letting go, and tapping. */
const [REACH, TOUCH] = [52, 34];
/** Pixels a press may wander and still be a tap, and a drag may reach and still be a slip. */
const [TAP, SLIP] = [8, 16];
/** How near to the dot at the end of a label's line counts as on the part. */
const GRAB = 16;
/** Kept free: the line that says what to do, and the button that turns the view. */
const [TOP, CORNER] = [60, 62];

export function createLabels({
  host,
  lines,
  canvas,
  camera,
  controls,
  calm,
  wake,
  play,
  onHold,
  onCard,
  onFocusLost,
  signal,
}: {
  host: HTMLElement;
  lines: SVGSVGElement;
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  controls: { enabled: boolean };
  calm: boolean;
  wake: () => void;
  play: Sound["play"];
  /** Something is held, and how; `miss`: it was let go over nothing, or over something that says `why` not. */
  onHold: (how: "tap" | "drag" | "miss" | null, why?: string) => void;
  /** The part being read about, if any. */
  onCard: (card: (Card & { held: boolean }) | null) => void;
  /** The label in focus went away. */
  onFocusLost: () => void;
  signal: AbortSignal;
}) {
  let all: Live[] = [];
  let picked: Item | null = null;
  /** `far`: the furthest it has been from where it was pressed. */
  type Hand = {
    x: number;
    y: number;
    far: number;
    moved: boolean;
    pointer: number;
  };
  let held: (Hand & { item: Item; from: string | null }) | null = null;
  let tug: (Hand & { l: Live; pull: NonNullable<Control["pull"]> }) | null =
    null;
  let reading: { from: Live; closed?: () => void } | null = null;
  let arc: { from: () => THREE.Vector3; to: () => THREE.Vector3 } | null = null;
  let dropped: { at: number; el?: HTMLElement } = { at: -1000 };
  /** This press has done its work, so the click after it does nothing. */
  let spent = false;
  let down: Offset = [0, 0];
  const caster = new THREE.Raycaster();
  const v = new THREE.Vector3();

  const bow = svg("g");
  for (const ring of RING) bow.append(svg("path", ring));
  lines.append(bow);
  signal.addEventListener("abort", () => bow.remove());

  function add(
    kind: Live["kind"],
    label: Omit<Label, "text"> & Pick<Note, "text">,
    onClick?: (e: MouseEvent) => void,
  ) {
    const el: HTMLElement = document.createElement(
      kind === "note" ? "span" : "button",
    );
    el.className = styles[kind];
    if (kind === "item") {
      const dots = document.createElement("span");
      dots.className = grip;
      el.append(dots);
    }
    if (label.dot) {
      const spot = document.createElement("span");
      spot.className = "size-2.75 rounded-full border-[1.5px] border-site-text";
      spot.style.background = label.dot;
      el.append(spot);
    }
    const words = typeof label.text === "function" ? label.text : undefined;
    const text = document.createTextNode(
      words ? words() : (label.text as string),
    );
    el.append(text);
    if (label.name) el.setAttribute("aria-label", label.name);
    // Until the scene is drawn there is no telling where it goes.
    el.style.visibility = "hidden";
    if (onClick) el.addEventListener("click", onClick);
    host.append(el);
    const line = svg("g");
    for (const stroke of LINE) line.append(svg("line", stroke));
    const dot = svg("g");
    for (const ring of kind === "place" ? RING : DOT)
      dot.append(svg("circle", ring));
    for (const [i, c] of [...dot.children].entries())
      c.setAttribute("r", i ? "2.5" : "4");
    lines.append(line, dot);
    const live: Live = {
      kind,
      label: label as Label,
      el,
      text,
      words,
      line,
      dot,
    };
    all.push(live);
    wake();
    return live;
  }
  const remove = (l: Live) => {
    const lost = l.el === document.activeElement;
    l.el.remove();
    l.line.remove();
    l.dot.remove();
    if (lost) onFocusLost();
  };
  /** How to take one away again. */
  const undo = (l: Live) => () => {
    if (reading?.from === l) closeCard();
    remove(l);
    all = all.filter((q) => q !== l);
    wake();
  };
  const find = (label: Label | null) => all.find((l) => l.label === label);
  const items = () => all.filter((l) => l.kind === "item");
  /** `back`: the place it is in counts too, as when it is dragged out of it. */
  const fits = (item: Item | null, l: Live, back: boolean) =>
    l.kind === "place" &&
    !!item &&
    (item.fits?.().includes(l.label.id) ?? true) &&
    (back || item.inside?.() !== l.label.id);
  const nod = createNod({
    find: (ids) =>
      picked || held || reading
        ? []
        : all
            .filter((l) => ids.includes(l.label.id))
            .map((l) => (l.el.hidden ? l.dot : l.el)),
    calm,
    signal,
  });

  function openCard(from: Live, card: Card, closed?: () => void) {
    closeCard();
    reading = { from, closed };
    const held = from.kind === "item";
    if (!held) from.el.setAttribute("aria-expanded", "true");
    onCard({ ...card, held });
    wake();
  }
  function closeCard() {
    if (!reading) return false;
    const { from, closed } = reading;
    reading = null;
    if (from.kind !== "item") from.el.setAttribute("aria-expanded", "false");
    onCard(null);
    closed?.();
    wake();
    return true;
  }

  function offer(item: Item | null, back = false) {
    for (const l of all) {
      // Names would be in the way of the rings.
      if (l.kind === "tag") l.el.hidden = !!item;
      if (l.kind === "place") l.el.hidden = !fits(item, l, back);
    }
    if (item) arc = null;
    wake();
  }
  function pick(item: Item | null, undone = false) {
    if (undone && picked) play("rest");
    closeCard();
    if (item) play("lift");
    picked = item;
    for (const l of items())
      l.el.setAttribute("aria-pressed", String(l.label === item));
    offer(item);
    onHold(item && "tap");
    const from = find(item);
    if (from && item?.card) openCard(from, item.card);
  }
  /** Puts what is held in a place. */
  function put(place: string) {
    const item = picked;
    if (!item) return;
    pick(null);
    item.drop(place);
    play("seat");
    // Its name says where it is, so that has to be right before it's read out.
    settle();
    find(item)?.el.focus({ preventScroll: true });
  }

  const toScreen = (
    at: THREE.Vector3,
    W = host.clientWidth,
    H = host.clientHeight,
  ) => {
    v.copy(at).project(camera);
    const x = ((v.x + 1) / 2) * W;
    const y = ((1 - v.y) / 2) * H;
    return { x, y, behind: v.z > 1 };
  };
  const offset = ({ off }: Label): Offset =>
    typeof off === "function" ? off() : (off ?? [0, -34]);
  const inHost = (e: PointerEvent | MouseEvent): Offset => {
    const r = host.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const aim = ([x, y]: Offset) => {
    const at = new THREE.Vector2(
      (x / host.clientWidth) * 2 - 1,
      1 - (y / host.clientHeight) * 2,
    );
    caster.setFromCamera(at, camera);
    return caster.ray;
  };
  /** Where the pointer is, on the plane a part moves on. */
  const onPlane = (e: PointerEvent, high: number) =>
    aim(inHost(e)).intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -high),
      new THREE.Vector3(),
    );
  const itemAt = (at: Offset) => {
    aim(at);
    const movable = items().map((l) => l.label as Item);
    return (
      movable.find((item) => caster.intersectObject(item.body(), true)[0]) ??
      // A wire is thin: the dot its label points at counts as well.
      movable.find((item) => {
        const dot = toScreen(item.at());
        return Math.hypot(dot.x - at[0], dot.y - at[1]) < GRAB;
      })
    );
  };
  /** The switch, plug or named part under a point. */
  const partAt = (at: Offset) => {
    const ray = aim(at);
    let best: Live | null = null;
    let near = Number.POSITIVE_INFINITY;
    for (const l of all) {
      const { body, hit } = l.body ?? {};
      const d =
        hit?.(ray) ??
        (body && caster.intersectObject(body(), true)[0]?.distance) ??
        near;
      if (d < near) {
        best = l;
        near = d;
      }
    }
    return best;
  };
  /** How far a label is, where it's drawn now. On it is no distance at all. */
  const away = (el: HTMLElement, x: number, y: number) => {
    const [r, h] = [el.getBoundingClientRect(), host.getBoundingClientRect()];
    const dx = Math.abs(r.left - h.left + r.width / 2 - x);
    const dy = Math.abs(r.top - h.top + r.height / 2 - y);
    return dx < r.width / 2 && dy < r.height / 2 ? 0 : Math.hypot(dx, dy);
  };
  /** The nearest place that fits. Its hole, its label and the label of a part that is in it all count. */
  const placeNear = ([x, y]: Offset, within: number) => {
    let best: Live | null = null;
    let reach = within;
    for (const l of all) {
      if (!fits(held?.item ?? picked, l, !!held)) continue;
      const at = toScreen(l.label.at());
      const d = Math.min(
        Math.hypot(at.x - x, at.y - y),
        away(l.el, x, y),
        ...items()
          .filter((q) => (q.label as Item).inside?.() === l.label.id)
          .map((q) => away(q.el, x, y)),
      );
      if (d < reach) {
        reach = d;
        best = l;
      }
    }
    return best;
  };

  const area = host.parentElement ?? host;
  // With a mouse, a drag ends in a click on the label it carried; only that
  // one is ignored. A finger's drag makes no click, and its next tap counts.
  host.addEventListener(
    "click",
    (e) => {
      if (
        e.timeStamp - dropped.at < 80 &&
        dropped.el?.contains(e.target as Node)
      )
        e.stopPropagation();
    },
    { capture: true, signal },
  );
  // Capture: this has to turn the camera controls off before they see the press.
  area.addEventListener(
    "pointerdown",
    (e) => {
      down = [e.clientX, e.clientY];
      spent = false;
      // A second finger: they meant to pinch the view. The camera controls
      // missed the first one and would turn it, so they rest until one lifts.
      if (held || tug) {
        putBack();
        controls.enabled = false;
        return;
      }
      if (!e.isPrimary) return;
      // A right-click, or Ctrl and click, belongs to the browser's menu.
      if (e.button !== 0 || e.ctrlKey) return;
      const over = all.find((l) => l.el.contains(e.target as Node));
      const bare = e.target === canvas;
      // Tapping an open ring puts the held part there, whatever is in it now.
      if (bare && picked && placeNear(inHost(e), TOUCH)) return;
      const hand = {
        x: e.clientX,
        y: e.clientY,
        far: 0,
        moved: false,
        pointer: e.pointerId,
      };
      const item =
        over?.kind === "item"
          ? (over.label as Item)
          : bare
            ? itemAt(inHost(e))
            : undefined;
      if (item) {
        held = { ...hand, item, from: item.inside?.() ?? null };
        controls.enabled = false;
        return;
      }
      const l = over ?? (bare ? partAt(inHost(e)) : null);
      if (!l?.control?.pull) return;
      tug = { ...hand, l, pull: l.control.pull };
      controls.enabled = false;
    },
    { capture: true, signal },
  );
  addEventListener(
    "pointermove",
    (e) => {
      const hand = held ?? tug;
      if (!hand) {
        if (e.pointerType !== "mouse" || e.buttons) return;
        const bare = e.target === canvas;
        const item = bare ? itemAt(inHost(e)) : undefined;
        const over = item ? find(item) : bare ? partAt(inHost(e)) : null;
        canvas.style.cursor = item ? "grab" : over ? "pointer" : "";
        for (const l of all) {
          // A name that shows only now has to stay while it is reached for.
          const on = l === over || l.el.contains(e.target as Node);
          if (on === l.el.hasAttribute("data-over")) continue;
          l.el.toggleAttribute("data-over", on);
          if (l.quiet) wake();
        }
        return;
      }
      if (e.pointerId !== hand.pointer) return;
      // The release was lost, to a menu or another window.
      if (e.pointerType === "mouse" && e.buttons === 0) return void putBack();
      const far = Math.hypot(e.clientX - hand.x, e.clientY - hand.y);
      hand.far = Math.max(hand.far, far);
      if (hand.far < TAP) return;
      if (tug) {
        tug.moved = true;
        const to = onPlane(e, tug.pull.high);
        if (to) tug.pull.carry(to);
        return wake();
      }
      if (!held) return;
      const { item } = held;
      if (!held.moved) {
        held.moved = true;
        pick(null);
        offer(item, true);
        onHold("drag");
        play("lift");
      }
      const to = onPlane(e, item.high);
      if (to) item.carry(to);
      const near = held.far < SLIP ? null : placeNear(inHost(e), REACH);
      for (const l of all) l.el.toggleAttribute("data-near", l === near);
      wake();
    },
    { signal },
  );
  function letGo() {
    held = tug = null;
    controls.enabled = true;
    for (const l of all) l.el.removeAttribute("data-near");
  }
  /** `from`: the place it was in. Taken out of it on purpose, it hasn't missed. */
  function land(
    item: Item,
    from: string | null,
    place: string | null,
    why?: string,
  ) {
    offer(null);
    item.drop(place);
    onHold(!place && (item.inside?.() ?? null) === from ? "miss" : null, why);
    play(place ? "seat" : "rest");
    wake();
  }
  /** Ends a drag as if it hadn't happened. False if there was none. */
  function putBack() {
    if (tug) {
      const { pull, moved } = tug;
      letGo();
      if (moved) pull.cancel();
      return true;
    }
    if (!held) return false;
    const { item, from, moved } = held;
    letGo();
    if (moved) {
      land(item, from, from);
      onHold(null);
    }
    return true;
  }
  /** What letting go of it on a part means: the place that is on it, or why not. */
  const onPart = (
    item: Item | null,
    at: Offset,
  ): { place?: string; why?: string } =>
    item?.onto?.[partAt(at)?.label.id ?? ""] ?? {};
  const release = (e: PointerEvent) => {
    const hand = held ?? tug;
    if (!hand) controls.enabled = true;
    if (!hand || e.pointerId !== hand.pointer) return;
    const { moved } = hand;
    const el = held ? find(held.item)?.el : tug?.l.el;
    if (moved) dropped = { at: e.timeStamp, el };
    spent = moved;
    if (tug) {
      if (e.type === "pointercancel" || !moved) return void putBack();
      const { pull } = tug;
      letGo();
      return pull.drop();
    }
    if (!held) return;
    const slip = moved && held.far < SLIP;
    if (e.type === "pointercancel" || slip) return void putBack();
    const { item, from } = held;
    const near = moved ? placeNear(inHost(e), REACH)?.label.id : undefined;
    letGo();
    if (moved) {
      const { place, why } = onPart(item, inHost(e));
      return land(item, from, near ?? place ?? null, why);
    }
    // A tap on the part itself; a tap on its label arrives as a click.
    if (e.target !== canvas) return;
    spent = true;
    if (picked === item) pick(null, true);
    else pick(item);
  };
  addEventListener("pointerup", release, { signal });
  addEventListener("pointercancel", release, { signal });
  canvas.addEventListener(
    "click",
    (e) => {
      if (spent || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > TAP)
        return;
      const ring = picked && placeNear(inHost(e), TOUCH);
      if (ring) return put(ring.label.id);
      const { place, why } = onPart(picked, inHost(e));
      const part = partAt(inHost(e));
      if (place) put(place);
      else if (why) {
        pick(null, true);
        onHold("miss", why);
      } else if (part) part.el.click();
      else if (!picked) closeCard();
    },
    { signal },
  );

  /** Puts every label where its part is on the screen now. */
  function settle() {
    const [W, H] = [host.clientWidth, host.clientHeight];
    for (const l of all) {
      const { name, ready } = l.control ?? {};
      if (l.words && l.text.data !== l.words()) l.text.data = l.words();
      if (l.bad) l.el.toggleAttribute("data-bad", l.bad());
      for (const [i, v] of l.cells?.read().entries() ?? [])
        l.cells?.squares[i].style.setProperty("--dark", v.toFixed(2));
      // Not while a part is held: one thing to do at a time.
      const next = !picked && !held && !!ready?.();
      if (l.control) l.el.toggleAttribute("data-ready", next);
      const said =
        l.kind === "item"
          ? `${l.label.text}, ${(l.label as Item).where()}`
          : name?.();
      if (said && l.el.getAttribute("aria-label") !== said)
        l.el.setAttribute("aria-label", said);
    }
    const shown = (l: Live) =>
      !l.el.hidden &&
      (!l.quiet ||
        l.el.matches("[data-over], [aria-expanded=true], :focus-visible"));
    // Everything is read before anything is written, or each label would make
    // the browser lay the page out again.
    const on = all.map((l) => ({ l, ...toScreen(l.label.at(), W, H) }));
    const seen = on
      .filter(({ l }) => shown(l))
      .map(({ l, x, y, behind }) => {
        const [ox, oy] = offset(l.label);
        const [w, h] = [l.el.offsetWidth, l.el.offsetHeight];
        return { l, x, y, behind, w, h, cx: x + ox, cy: y + oy };
      });
    spread(seen, { W, H, top: TOP, corner: CORNER });
    const rings = on.filter(({ l }) => l.kind === "place" && !l.el.hidden);
    for (const { l, x, y, behind, w, h, cx, cy } of seen) {
      l.el.style.transform = `translate(${(cx - w / 2).toFixed(1)}px,${(cy - h / 2).toFixed(1)}px)`;
      for (const stroke of l.line.children) {
        stroke.setAttribute("x1", x.toFixed(1));
        stroke.setAttribute("y1", y.toFixed(1));
        stroke.setAttribute("x2", cx.toFixed(1));
        stroke.setAttribute("y2", cy.toFixed(1));
      }
      // A part's name must not end up on some other part when its own is out
      // of the picture.
      const outside = x < 0 || y < 0 || x > W || y > H;
      const lost = outside && (l.kind === "tag" || l.kind === "part");
      l.el.style.visibility = behind || lost ? "hidden" : "";
    }
    for (const { l, x, y } of on) {
      const clear = shown(l) && l.el.style.visibility === "";
      l.line.style.display = clear ? "" : "none";
      const open = l.kind === "place" && l.open?.();
      l.dot.style.display = clear || open ? "" : "none";
      l.dot.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      );
      if (l.kind !== "place") continue;
      const gaps = rings.filter((q) => q.l !== l);
      const size = ringSize(gaps.map((q) => Math.hypot(q.x - x, q.y - y)));
      for (const c of l.dot.children) c.setAttribute("r", size.toFixed(1));
    }
    bow.style.display = arc ? "" : "none";
    if (!arc) return;
    const d = arrow(toScreen(arc.from(), W, H), toScreen(arc.to(), W, H));
    for (const p of bow.children) p.setAttribute("d", d);
  }

  /** Puts back what is held, or closes the open card. False if there was neither. */
  function cancel() {
    if (putBack()) return true;
    if (!picked) {
      const el = reading?.from.el;
      el?.focus({ preventScroll: true });
      return closeCard();
    }
    const el = find(picked)?.el;
    pick(null, true);
    el?.focus({ preventScroll: true });
    return true;
  }

  return {
    clear() {
      const was = all;
      all = [];
      reading = held = tug = picked = arc = null;
      was.forEach(remove);
      controls.enabled = true;
      onHold(null);
      onCard(null);
    },
    item(item: Item) {
      const l = add("item", item, (e) => {
        if (picked === item) return pick(null, true);
        pick(item);
        if (e.detail !== 0) return;
        // From the keyboard, go straight to where else it could go.
        settle();
        all.find((q) => fits(item, q, false))?.el.focus();
      });
      l.el.setAttribute("aria-pressed", "false");
    },
    place(place: Place) {
      const l = add("place", place, () => put(place.id));
      l.open = place.open;
      offer(picked);
    },
    /** Returns how to take it away. */
    control(control: Control) {
      const l = add("control", { ...control, name: undefined }, () => {
        if (picked) pick(null, true);
        closeCard();
        control.press();
        wake();
      });
      l.control = control;
      l.body = control;
      return undo(l);
    },
    tag(tag: Tag) {
      const l = add(tag.tone === "big" ? "part" : "tag", tag, () => {
        if (reading?.from === l) return void closeCard();
        if (picked) pick(null, true);
        openCard(l, tag.card(), () => tag.opened?.(false));
        tag.opened?.(true);
      });
      l.el.setAttribute("aria-expanded", "false");
      l.body = tag;
      if (tag.tone === "quiet") {
        l.quiet = true;
        l.el.className = cn(l.el.className, unseen);
        for (const turn of ["focus", "blur"]) l.el.addEventListener(turn, wake);
      }
      return undo(l);
    },
    /** Returns how to take it away. */
    note(label: Note) {
      const l = add("note", label);
      l.bad = label.bad;
      return undo(l);
    },
    /** What the sensors see: a square each, from white to black. */
    readout(label: Note, read: () => number[]) {
      const l = add("note", label);
      const squares = read().map(() => {
        const square = document.createElement("span");
        square.className = cell;
        l.el.append(square);
        return square;
      });
      l.cells = { squares, read };
      return undo(l);
    },
    /** Marks the parts to blame. Returns how to clear them. */
    blame(...ids: string[]) {
      const to = items().filter((l) => ids.includes(l.label.id));
      for (const l of to) l.el.setAttribute("data-fault", "");
      return () => {
        for (const l of to) l.el.removeAttribute("data-fault");
      };
    },
    /** A dashed arrow, until something is picked up. */
    arrow(from: () => THREE.Vector3, to: () => THREE.Vector3) {
      arc = { from, to };
      wake();
    },
    /** What the task names, for the hint after a pause. */
    nod,
    closeCard,
    cancel,
    settle,
  };
}
