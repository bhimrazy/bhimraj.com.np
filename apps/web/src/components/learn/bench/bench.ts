import * as THREE from "three";
import { nextPaint } from "../next-paint";
import { createCamera, type View } from "./camera";
import type { Card } from "./card";
import type { V3 } from "./geo";
import { createLabels } from "./labels";
import { shared } from "./materials";
import { createSound, type Sound } from "./sound";
import { createStage, EXPOSURE } from "./stage";
import { follow } from "./steps/follow";
import { led } from "./steps/led";
import { motor } from "./steps/motor";
import { robot } from "./steps/robot";
import { steer } from "./steps/steer";
import { straight } from "./steps/straight";

export type Said = {
  tone: "plain" | "ok" | "bad";
  head: string;
  body: string;
  /** Something has been changed since. */
  past?: boolean;
};
/** `main`: the only way on, as after a wrong try. */
export type Act = { text: string; run: () => void; main?: boolean };
export type Caption = {
  step: number;
  /** The one thing to do next. */
  now: string;
  said: Said | null;
  /** The part being read about. A held one has to be put down, not closed. */
  card: (Card & { held: boolean }) | null;
  /** Ways to look at it again; the work itself is done in the scene. */
  acts: Act[];
  /** Goes on to the next step, once this one is solved. */
  onward: (() => void) | null;
  /** The last step is done. */
  finished: boolean;
};
const BLANK = {
  now: "",
  said: null,
  card: null,
  acts: [],
  onward: null,
  finished: false,
};
/** What there is more to read about. */
export type Topic = "resistor";

export type StepScene = (s: Shell) => void;
const scenes: StepScene[] = [robot, led, motor, straight, steer, follow];

const GONE: Said = {
  tone: "plain",
  head: "The picture went away",
  body: "Your browser needed the graphics memory. It should come back on its own.",
};

/** Said in place of the task while a part is held. */
const HOLDING = {
  tap: "Choose a place.",
  drag: "Let go over a ring.",
  miss: "Missed. Let go right over a ring.",
};
/** Seconds the last of those stays up, and a reason why not. */
const [MISSED, WHY] = [2.5, 4.5];

type LookOptions = { cut?: boolean; seconds?: number };
/** Called each frame until it returns false: nothing moves any more. */
type Tick = (dt: number) => boolean;
type Ease = { t: number; seconds: number; move: (k: number) => void };

/**
 * Runs the steps in a scene that draws only while something moves. Throws
 * where there is no WebGL.
 */
export function createBench({
  scene: host,
  labels: labelHost,
  lines,
  calm,
  sound: soundOn,
  onCaption,
  onView,
  onReady,
  onDone,
  onTopic,
  onFocusLost,
}: {
  scene: HTMLElement;
  labels: HTMLElement;
  lines: SVGSVGElement;
  /** Reduced motion: no camera flights, no smoke. */
  calm: boolean;
  sound: boolean;
  onCaption: (c: Caption) => void;
  /** Whether the learner has turned the camera away from the step's view. */
  onView: (turned: boolean) => void;
  onReady: () => void;
  onDone: (step: number) => void;
  onTopic: (topic: Topic) => void;
  /** The control in focus went away. */
  onFocusLost: () => void;
}) {
  const off = new AbortController();
  const { signal } = off;
  // A new canvas each time: a stopped one can't draw again.
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 block size-full touch-none";
  canvas.setAttribute("aria-hidden", "true");
  // The step before, fading out over the new one.
  const old = document.createElement("canvas");
  old.className = "pointer-events-none absolute inset-0 size-full opacity-0";
  old.setAttribute("aria-hidden", "true");
  host.prepend(canvas, old);
  let stage: ReturnType<typeof createStage>;
  try {
    stage = createStage(canvas);
  } catch (e) {
    canvas.remove();
    old.remove();
    throw e;
  }
  const { scene, camera, controls, renderer } = stage;
  const view = createCamera(stage, calm);
  const sound = createSound(soundOn);
  for (const press of ["pointerup", "click", "keydown"])
    addEventListener(press, sound.wake, { capture: true, signal });
  const world = new THREE.Group();
  scene.add(world);

  let raf = 0;
  let last = 0;
  let awake = 0;
  let drawing = false;
  let building = false;
  let latest = 0;
  let drawn = false;
  let slow = 0;
  let tick: Tick | null = null;
  let easing: Ease[] = [];

  function wake(seconds = 0.4) {
    awake = Math.max(awake, seconds);
    if (raf || drawing || building || document.hidden || signal.aborted) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function frame(now: number) {
    raf = 0;
    drawing = true;
    const real = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, real);
    last = now;
    const flying = view.fly(dt);
    let busy = flying;
    if (tick) busy = tick(dt) || busy;
    for (const e of easing) {
      e.t = Math.min(1, e.t + dt / e.seconds);
      e.move(e.t);
    }
    easing = easing.filter((e) => e.t < 1);
    busy = busy || easing.length > 0;
    // In the air the new view's distance limits don't apply yet.
    if (!flying) busy = controls.update() || busy;
    awake -= dt;
    draw();
    if (!drawn) onReady();
    drawn = true;
    drawing = false;
    // A device that can't keep up gets fewer pixels, not a slower robot. The
    // limit lets a steady 30 a second pass: battery savers hold a screen there.
    slow = busy && real > 0.04 ? slow + 1 : Math.max(0, slow - 1);
    const ratio = renderer.getPixelRatio();
    if (slow > 20 && ratio > 1) {
      renderer.setPixelRatio(Math.max(1, ratio - 0.5));
      stage.resize();
      draw();
      slow = 0;
    }
    if (busy || awake > 0) raf = requestAnimationFrame(frame);
    else sound.motors();
  }
  function halt() {
    cancelAnimationFrame(raf);
    raf = 0;
    sound.motors();
  }
  function draw() {
    renderer.render(scene, camera);
    labels.settle();
  }
  /** Moves something over a moment, `k` from 0 to 1. At once with reduced motion. */
  function ease(seconds: number, move: (k: number) => void) {
    if (calm) return move(1);
    move(0);
    easing.push({ t: 0, seconds, move });
    wake();
  }
  function keepPicture() {
    if (!drawn || building) return;
    // A canvas can only be copied straight after it is drawn.
    renderer.render(scene, camera);
    old.width = canvas.width;
    old.height = canvas.height;
    old.getContext("2d")?.drawImage(canvas, 0, 0);
    old.style.opacity = "1";
  }
  function fadePicture() {
    if (old.style.opacity !== "1") return;
    old.style.opacity = "";
    old.animate({ opacity: [1, 0] }, 180);
  }

  let missed = 0;
  signal.addEventListener("abort", () => clearTimeout(missed));
  const labels = createLabels({
    host: labelHost,
    lines,
    canvas,
    camera,
    controls,
    calm,
    wake: () => wake(0.1),
    play: sound.play,
    onHold(how, why) {
      clearTimeout(missed);
      show({ now: how ? (why ?? HOLDING[how]) : task });
      if (how !== "miss") return;
      const stays = why ? WHY : MISSED;
      missed = window.setTimeout(() => show({ now: task }), stays * 1000);
    },
    onCard: (card) => show({ card }),
    onFocusLost,
    signal,
  });
  controls.addEventListener("change", () => wake(0.1));
  let turned = false;
  let chasing = false;
  // On the first move, not the press: a tap doesn't turn anything.
  const take = () => {
    if (turned || !controls.enabled) return;
    view.stop();
    turned = true;
    onView(true);
  };
  canvas.addEventListener("pointermove", (e) => e.buttons && take(), {
    signal,
  });
  canvas.addEventListener("wheel", take, { signal, passive: true });
  let before: Said | null = null;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) sound.motors();
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      halt();
      before = caption.said;
      show({ said: GONE });
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      stage.reflect();
      if (caption.said === GONE) show({ said: before });
      wake(1);
    },
    { signal },
  );

  /** Like a camera: something very bright in view darkens the rest. */
  const expose = (k: number) => {
    renderer.toneMappingExposure = EXPOSURE * k;
  };

  let asked: View | null = null;
  function look(next: View, how?: LookOptions) {
    asked = next;
    view.look(next, how);
    turned = chasing = false;
    onView(false);
    wake();
  }

  let passed = false;
  let caption: Caption = { step: 0, ...BLANK };
  /** The step's own words, under whatever is said while a part is held. */
  let task = "";
  const show = (change: Partial<Caption>) => {
    caption = { ...caption, ...change };
    onCaption(caption);
  };
  /** Without words it clears the last result. */
  const say = (tone: Said["tone"] = "plain", head = "", body = "") =>
    show({ said: head ? { tone, head, body } : null });

  /** Frees an object's shapes and pictures; shared materials stay. */
  function free(root: THREE.Object3D) {
    root.traverse((o) => {
      const mesh = o instanceof THREE.Mesh;
      if (!mesh && !(o instanceof THREE.Sprite)) return;
      if (mesh) o.geometry.dispose();
      for (const m of [o.material].flat()) {
        if (shared.has(m)) continue;
        m.map?.dispose();
        m.dispose();
      }
    });
    root.removeFromParent();
  }
  function clear() {
    tick = null;
    easing = [];
    labels.clear();
    for (const o of [...world.children]) free(o);
    expose(1);
  }

  /** Builds the step in pieces, with the screen updated between them. */
  async function go(step: number) {
    const mine = ++latest;
    const stale = () => mine !== latest || signal.aborted;
    halt();
    keepPicture();
    building = true;
    clear();
    task = "";
    passed = false;
    show({ step, ...BLANK });
    await nextPaint();
    if (stale()) return;
    scenes[step](shell);
    await nextPaint();
    if (stale()) return;
    // Setting up audio takes a moment, so if it's allowed already, not at the first press.
    if (!drawn && navigator.userActivation?.hasBeenActive) sound.wake();
    // The shaders, built off the main thread.
    await renderer.compileAsync(scene, camera).catch(() => {});
    if (stale()) return;
    building = false;
    wake(0.6);
    fadePicture();
    // First the scene, then what can be done in it.
    if (!calm)
      labelHost.animate(
        { opacity: [0, 1] },
        { duration: 250, delay: 350, fill: "backwards" },
      );
  }

  const shell: Shell = {
    world,
    labels,
    calm,
    look,
    wake,
    say,
    past() {
      if (caption.said && caption.said !== GONE)
        show({ said: { ...caption.said, past: true } });
    },
    now(text: string, ...ids: string[]) {
      task = text;
      show({ now: text });
      labels.nod(ids);
    },
    /** Replaces all the caption's plain buttons. After the finish, this is back to work. */
    acts: (...acts: Act[]) => show({ acts, finished: false }),
    solved(onward = shell.next) {
      if (!passed) onDone(caption.step);
      passed = true;
      show({ onward });
    },
    topic: onTopic,
    expose,
    free,
    sound,
    ease,
    tall: view.tall,
    /** Follows something that moves, unless the learner has turned the view. */
    chase(at: V3, eye: V3 | null, dt: number) {
      if (turned) return;
      chasing = true;
      view.chase(at, eye, dt);
    },
    run(fn: Tick | null) {
      tick = fn;
      wake();
    },
    next() {
      if (scenes[caption.step + 1]) return void go(caption.step + 1);
      sound.play("done");
      show({ finished: true, said: null, onward: null });
    },
  };

  stage.resize();
  const watch = new ResizeObserver(() => {
    stage.resize();
    if (asked && !turned && !chasing) look(asked, { cut: true });
    if (!drawn || building) return;
    // The new size emptied the canvas; don't leave it so until the next frame.
    controls.update();
    draw();
  });
  watch.observe(host);

  return {
    go,
    /** Back to the step's own view. */
    reset: () => asked && look(asked),
    /** Round to a side, in degrees, or closer: the view without a pointer. */
    turn(degrees: number, closer = 1) {
      view.nudge(THREE.MathUtils.degToRad(degrees), closer);
      turned = true;
      onView(true);
      wake();
    },
    /** Puts back what is picked up, or closes the open card. False if there was neither. */
    cancel: labels.cancel,
    sound: sound.turn,
    destroy() {
      off.abort();
      halt();
      sound.close();
      watch.disconnect();
      clear();
      // They outlive the bench, and would keep its renderer alive.
      for (const m of shared) m.dispose();
      stage.destroy();
      canvas.remove();
      old.remove();
    },
  };
}
export type Bench = ReturnType<typeof createBench>;
export type Shell = {
  world: THREE.Group;
  labels: ReturnType<typeof createLabels>;
  calm: boolean;
  look: (view: View, how?: LookOptions) => void;
  wake: (seconds?: number) => void;
  say: (tone?: Said["tone"], head?: string, body?: string) => void;
  /** What was said is about the last try: it stays to be read, but quietly. */
  past: () => void;
  /** The one thing to do next: a verb first, 45 characters at most. `ids`: the labels it is about. */
  now: (text: string, ...ids: string[]) => void;
  acts: (...acts: Act[]) => void;
  /** The step is done. Offers the way on, from now until it is left. */
  solved: (onward?: () => void) => void;
  /** Opens what there is to read about something. */
  topic: (topic: Topic) => void;
  expose: (k: number) => void;
  free: (o: THREE.Object3D) => void;
  sound: Pick<Sound, "play" | "motors">;
  ease: (seconds: number, move: (k: number) => void) => void;
  /** A portrait window. */
  tall: () => boolean;
  /** Follows something from `eye`, or from where the view is now. */
  chase: (at: V3, eye: V3 | null, dt: number) => void;
  run: (fn: Tick | null) => void;
  next: () => void;
};
