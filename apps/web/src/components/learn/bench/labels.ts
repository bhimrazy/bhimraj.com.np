import * as THREE from "three";
import { cn } from "@/lib/utils";
import { type Box, type Card, cardElement, cardSpot, cardText } from "./card";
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
  /** Places it may go; any of them if left out. */
  fits?: string[];
  /** Shown while it is held by a tap. */
  card?: Card;
  carry: (to: THREE.Vector3) => void;
  /** `place` is null when let go over nothing. */
  drop: (place: string | null) => void;
};
/** `full`: something is in it already, so it needs no ring. */
type Place = Label & { full?: () => boolean };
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
    };
  };
/** A part's name; tapping it opens its card. */
export type Tag = Label &
  Body & {
    card: () => Card;
    /** Reading about parts is the task, so it stands out. */
    big?: boolean;
    opened?: (open: boolean) => void;
  };

const chip =
  "pointer-events-auto absolute top-0 left-0 inline-flex min-h-8 touch-none items-center gap-1.5 rounded-lg border border-site-border-hover bg-site-bg px-2.5 text-sm font-medium whitespace-nowrap text-site-text select-none dark:border-white/25";
const button =
  "cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-2 hover:border-site-text data-over:border-site-text data-fault:border-site-danger dark:data-fault:border-site-danger focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-site-accent focus-visible:ring-6 focus-visible:ring-site-bg aria-pressed:border-site-accent aria-pressed:bg-site-bg-tertiary aria-expanded:border-site-accent forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]";
const styles = {
  item: cn(chip, button, "cursor-grab"),
  place: cn(
    chip,
    button,
    "border-dashed border-site-accent data-near:border-solid data-near:bg-site-bg-tertiary dark:border-site-accent",
  ),
  control: cn(
    chip,
    button,
    "min-h-9 border-[1.5px] border-site-text px-3 font-semibold data-ready:border-site-accent data-ready:bg-site-accent data-ready:text-site-on-accent dark:border-site-text dark:data-ready:border-site-accent",
  ),
  part: cn(chip, button),
  tag: cn(
    chip,
    button,
    "min-h-6 rounded-md border-transparent px-1.5 text-xs text-site-text-secondary dark:border-transparent",
  ),
  note: cn(chip, "pointer-events-none"),
};
/** Six dots: this one can be carried. */
const grip =
  "h-3 w-1.75 forced-color-adjust-none bg-[radial-gradient(circle,var(--color-site-text-tertiary)_1.1px,transparent_1.5px)] bg-size-[3.5px_4px]";
/** Amber on black, in both themes: it has to show on wood, paper and dark parts. */
const RING = [
  "fill-none stroke-black/85 stroke-5 group-data-open:stroke-7",
  "fill-none stroke-amber-400 stroke-2 [stroke-dasharray:5_3.5] group-data-open:stroke-3 group-data-open:[stroke-dasharray:none]",
];

type Live = {
  kind: keyof typeof styles;
  label: Label;
  el: HTMLElement;
  /** The words on it, for a control. */
  text: Text;
  line: SVGLineElement;
  /** Marks the spot itself: a point, or a place's ring. */
  dot: SVGGElement;
  control?: Control;
  body?: Body;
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
/** Kept free at the top of the scene for the line that says what to do. */
const TOP = 60;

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
  /** Something is held, and how, or nothing is. */
  onHold: (how: "tap" | "drag" | null) => void;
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
  let card: {
    el: HTMLElement;
    from: Live;
    spot: number;
    closed?: () => void;
  } | null = null;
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
  /** Reads a card out: it appears away from the focus. */
  const spoken = document.createElement("p");
  spoken.className = "sr-only";
  spoken.setAttribute("role", "status");
  host.append(spoken);
  signal.addEventListener("abort", () => {
    spoken.remove();
    bow.remove();
  });

  function add(
    kind: Live["kind"],
    label: Label,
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
    const text = document.createTextNode(label.text);
    el.append(text);
    if (label.name) el.setAttribute("aria-label", label.name);
    // Until the scene is drawn there is no telling where it goes.
    el.style.visibility = "hidden";
    if (onClick) el.addEventListener("click", onClick);
    host.append(el);
    const line = svg(
      "line",
      "stroke-site-text stroke-[1.5] dark:stroke-site-bg",
    );
    const dot = svg("g", "group");
    const rings =
      kind === "place" ? RING : ["fill-site-text dark:fill-site-bg"];
    for (const ring of rings) dot.append(svg("circle", ring));
    for (const c of dot.children) c.setAttribute("r", "2.5");
    lines.append(line, dot);
    const live: Live = { kind, label, el, text, line, dot };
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
    if (card?.from === l) closeCard();
    remove(l);
    all = all.filter((q) => q !== l);
    wake();
  };
  const find = (label: Label | null) => all.find((l) => l.label === label);
  const items = () => all.filter((l) => l.kind === "item");
  const fits = (item: Item | null, l: Live) =>
    l.kind === "place" &&
    !!item &&
    (!item.fits || item.fits.includes(l.label.id));
  const nod = createNod({
    find: (ids) =>
      picked || held || card
        ? []
        : all
            .filter((l) => ids.includes(l.label.id))
            .map((l) => (l.el.hidden ? l.dot : l.el)),
    calm,
    signal,
  });

  function openCard(from: Live, words: Card, closed?: () => void) {
    closeCard();
    const { act } = words;
    const run = () => {
      closeCard();
      act?.run();
    };
    const el = cardElement({ ...words, act: act && { ...act, run } }, cancel);
    el.style.visibility = "hidden";
    from.el.after(el);
    if (from.kind !== "item") from.el.setAttribute("aria-expanded", "true");
    card = { el, from, spot: -1, closed };
    spoken.textContent = cardText(words);
    wake();
  }
  function closeCard() {
    if (!card) return false;
    const { el, from, closed } = card;
    card = null;
    const inside = el.contains(document.activeElement);
    el.remove();
    if (from.kind !== "item") from.el.setAttribute("aria-expanded", "false");
    if (inside) from.el.focus({ preventScroll: true });
    spoken.textContent = "";
    closed?.();
    wake();
    return true;
  }

  function offer(item: Item | null) {
    for (const l of all) {
      // Names would be in the way of the rings.
      if (l.kind === "tag") l.el.hidden = !!item;
      if (l.kind !== "place") continue;
      const open = fits(item, l);
      l.el.hidden = !open;
      l.line.style.display = open ? "" : "none";
      l.dot.toggleAttribute("data-open", open);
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

  const toScreen = (at: THREE.Vector3) => {
    v.copy(at).project(camera);
    const x = ((v.x + 1) / 2) * host.clientWidth;
    const y = ((1 - v.y) / 2) * host.clientHeight;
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
    return items()
      .map((l) => l.label as Item)
      .find((item) => caster.intersectObject(item.body(), true).length > 0);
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
  /** The nearest place that fits; its hole and its label both count. */
  const placeNear = ([x, y]: Offset, within: number) => {
    let best: Live | null = null;
    let reach = within;
    for (const l of all) {
      if (!fits(held?.item ?? picked, l)) continue;
      const at = toScreen(l.label.at());
      const [ox, oy] = offset(l.label);
      const d = Math.min(
        Math.hypot(at.x - x, at.y - y),
        Math.hypot(at.x + ox - x, at.y + oy - y),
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
      // A right-click, or Ctrl and click, belongs to the browser's menu.
      if (held || tug || e.button !== 0 || e.ctrlKey) return;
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
        for (const l of all) l.el.toggleAttribute("data-over", l === over);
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
        offer(item);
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
  function land(item: Item, place: string | null) {
    offer(null);
    onHold(null);
    item.drop(place);
    play(place ? "seat" : "rest");
    wake();
  }
  /** Ends a drag as if it hadn't happened. False if there was none. */
  function putBack() {
    if (tug) {
      const { pull, moved } = tug;
      letGo();
      if (moved) pull.drop();
      return true;
    }
    if (!held) return false;
    const { item, from, moved } = held;
    letGo();
    if (moved) land(item, from);
    return true;
  }
  const release = (e: PointerEvent) => {
    const hand = held ?? tug;
    if (!hand || e.pointerId !== hand.pointer) return;
    const { moved } = hand;
    const el = held ? find(held.item)?.el : tug?.l.el;
    if (moved) dropped = { at: e.timeStamp, el };
    spent = moved;
    if (tug) return void putBack();
    if (!held) return;
    const slip = moved && held.far < SLIP;
    if (e.type === "pointercancel" || slip) return void putBack();
    const { item } = held;
    const place = moved ? placeNear(inHost(e), REACH) : null;
    letGo();
    if (moved) return land(item, place?.label.id ?? null);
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
      const part = partAt(inHost(e));
      if (part) part.el.click();
      else if (!picked) closeCard();
    },
    { signal },
  );

  /** Puts every label where its part is on the screen now. */
  function settle() {
    const [W, H] = [host.clientWidth, host.clientHeight];
    for (const l of all) {
      const { text, name, ready } = l.control ?? {};
      if (text && l.text.data !== text()) l.text.data = text();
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
    const seen = all
      .filter((l) => !l.el.hidden)
      .map((l) => {
        const { x, y, behind } = toScreen(l.label.at());
        const [ox, oy] = offset(l.label);
        const [w, h] = [l.el.offsetWidth, l.el.offsetHeight];
        return { l, x, y, behind, w, h, cx: x + ox, cy: y + oy };
      });
    type Seen = (typeof seen)[number];
    const keepIn = (q: Seen) => {
      q.cx = Math.max(q.w / 2 + 6, Math.min(W - q.w / 2 - 6, q.cx));
      q.cy = Math.max(q.h / 2 + TOP, Math.min(H - q.h / 2 - 6, q.cy));
    };
    seen.forEach(keepIn);
    // Labels that would cover each other slide apart, up or down.
    for (let pass = 0; pass < 4; pass++)
      for (const [i, a] of seen.entries())
        for (const b of seen.slice(i + 1)) {
          const over = (a.h + b.h) / 2 + 6 - Math.abs(a.cy - b.cy);
          if (over <= 0 || Math.abs(a.cx - b.cx) >= (a.w + b.w) / 2 + 6)
            continue;
          const up = a.cy <= b.cy ? 1 : -1;
          a.cy -= (over / 2) * up;
          b.cy += (over / 2) * up;
          keepIn(a);
          keepIn(b);
        }
    const rings = all
      .filter((l) => l.kind === "place")
      .map((l) => toScreen(l.label.at()));
    /** Whether the open card lies over a label. */
    let covers = (_: Seen) => false;
    if (card) {
      const { el, from } = card;
      const clear: Box[] = seen
        .filter(({ l }) => l === from || l.kind !== "tag")
        .map(({ cx, cy, w, h }) => ({ cx, cy, w, h }));
      for (const l of all) {
        if (l.kind !== "place" || l.el.hidden) continue;
        const { x, y } = toScreen(l.label.at());
        // A ring the card would hide is one the learner can't find.
        for (let i = 0; i < 6; i++) clear.push({ cx: x, cy: y, w: 60, h: 60 });
      }
      const at = cardSpot(
        { w: el.offsetWidth, h: el.offsetHeight },
        toScreen(from.label.at()),
        { W, H, top: TOP },
        clear,
        card.spot,
        from.kind === "part" ? 170 : 60,
      );
      card.spot = at.spot;
      const [cardW, cardH] = [el.offsetWidth, el.offsetHeight];
      el.style.transform = `translate(${(at.cx - cardW / 2).toFixed(1)}px,${(at.cy - cardH / 2).toFixed(1)}px)`;
      el.style.visibility = "";
      covers = ({ cx, cy, w, h }) =>
        Math.abs(at.cx - cx) < (cardW + w) / 2 &&
        Math.abs(at.cy - cy) < (cardH + h) / 2;
    }
    for (const q of seen) {
      const { l, x, y, behind, w, h, cx, cy } = q;
      l.el.style.transform = `translate(${(cx - w / 2).toFixed(1)}px,${(cy - h / 2).toFixed(1)}px)`;
      l.line.setAttribute("x1", x.toFixed(1));
      l.line.setAttribute("y1", y.toFixed(1));
      l.line.setAttribute("x2", cx.toFixed(1));
      l.line.setAttribute("y2", cy.toFixed(1));
      // A part's name must not end up on some other part when its own is out
      // of the picture, or stick out from under a card.
      const outside = x < 0 || y < 0 || x > W || y > H;
      const named = l.kind === "tag" || l.kind === "part";
      const lost = named && (outside || (l !== card?.from && covers(q)));
      const gone = behind || lost ? "hidden" : "";
      for (const el of [l.el, l.line, l.dot]) el.style.visibility = gone;
    }
    for (const l of all) {
      if (l.el.hidden && l.kind !== "place") {
        for (const el of [l.line, l.dot]) el.style.visibility = "hidden";
        continue;
      }
      const { x, y } = toScreen(l.label.at());
      l.dot.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      );
      if (l.kind !== "place") continue;
      const taken = l.el.hidden && (l.label as Place).full?.();
      l.dot.style.display = taken ? "none" : "";
      // Smaller where two would run into each other.
      const gaps = rings.map((q) => Math.hypot(q.x - x, q.y - y));
      const near = Math.min(...gaps.filter((d) => d > 0.5), 26);
      const r = Math.max(5, near / 2 - 3).toFixed(1);
      for (const c of l.dot.children) c.setAttribute("r", r);
    }
    bow.style.display = arc ? "" : "none";
    if (arc) {
      const [a, b] = [toScreen(arc.from()), toScreen(arc.to())];
      // Bows out to one side, and stops short of the ring.
      const top = [
        (a.x + b.x) / 2 + (b.y - a.y) * -0.4,
        (a.y + b.y) / 2 + (b.x - a.x) * 0.4,
      ];
      const back = Math.hypot(b.x - top[0], b.y - top[1]) || 1;
      const [ux, uy] = [(b.x - top[0]) / back, (b.y - top[1]) / back];
      const [ex, ey] = [b.x - ux * 22, b.y - uy * 22];
      const wing = (k: number) =>
        `L${ex - ux * 9 + uy * 7 * k} ${ey - uy * 9 - ux * 7 * k}`;
      const d = `M${a.x} ${a.y}Q${top[0]} ${top[1]} ${ex} ${ey}${wing(1)}M${ex} ${ey}${wing(-1)}`;
      for (const p of bow.children) p.setAttribute("d", d);
    }
  }

  /** Puts back what is held, or closes the open card. False if there was neither. */
  function cancel() {
    if (putBack()) return true;
    if (!picked) return closeCard();
    const el = find(picked)?.el;
    pick(null, true);
    el?.focus({ preventScroll: true });
    return true;
  }

  return {
    clear() {
      const inside = card?.el.contains(document.activeElement);
      card?.el.remove();
      spoken.textContent = "";
      const was = all;
      all = [];
      card = held = tug = picked = arc = null;
      was.forEach(remove);
      controls.enabled = true;
      onHold(null);
      if (inside) onFocusLost();
    },
    item(item: Item) {
      const l = add("item", item, (e) => {
        if (picked === item) return pick(null, true);
        pick(item);
        if (e.detail !== 0) return;
        // From the keyboard, go straight to where else it could go.
        settle();
        const now = item.inside?.();
        all.find((q) => fits(item, q) && q.label.id !== now)?.el.focus();
      });
      l.el.setAttribute("aria-pressed", "false");
    },
    place(place: Place) {
      add("place", place, () => put(place.id));
      offer(picked);
    },
    /** Returns how to take it away. */
    control(control: Control) {
      const { id, at, off, text } = control;
      const l = add("control", { id, at, off, text: text() }, () => {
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
      const l = add(tag.big ? "part" : "tag", tag, () => {
        if (card?.from === l) return void closeCard();
        if (picked) pick(null, true);
        openCard(l, tag.card(), () => tag.opened?.(false));
        tag.opened?.(true);
      });
      l.el.setAttribute("aria-expanded", "false");
      l.body = tag;
      return undo(l);
    },
    /** Words that aren't a control. Returns how to take them away. */
    note(label: Label, tone?: "bad") {
      const l = add("note", label);
      if (tone === "bad") l.el.classList.add("border-site-danger!");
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
