import * as THREE from "three";
import { advance, begin, type Call, referee, STEER, WIDE } from "@/lib/lab/run";
import { about } from "../about";
import type { StepScene } from "../bench";
import type { View } from "../camera";
import { box, mesh } from "../geo";
import { M } from "../materials";
import { AXLE_X, createRobot } from "../robot";
import { createTrack } from "../track";
import { createTrail } from "../trail";
import {
  lamps,
  line,
  moving,
  ORANGE,
  OVERHEAD,
  PAPER,
  pose,
  roll,
  START,
} from "./driving";

/** Where the sensors bolt on, in cm ahead of the wheels. The first is too close. */
const HOLES = [4, 8, 12, 15];
/** Seconds before the buttons change after a lap: a finger may be on its way to "Play at 2×". */
const REST = 0.8;
const BEFORE = 0x857b68;
const ASIDE = 8.6;

export const follow: StepScene = (s) => {
  s.world.add(createTrack(line).translateY(PAPER));
  let hole = 0;
  /** The hole of the last clean lap. */
  let clean = -1;
  /** The hole of the last lap, whatever came of it. */
  let tried = -1;
  /** Whether each place tried so far made a good lap. */
  const results = new Map<number, boolean>();
  const tick = (cm: number) =>
    results.has(cm) ? (results.get(cm) ? " ✓" : " ✗") : "";
  /** What to do next with the sensors, after the last lap. */
  let hint = "";
  let pace = 1;
  let parade = false;
  let on = false;
  let t = 0;
  /** Seconds left before the buttons come. */
  let rest = 0;
  let judge = referee();
  const bot = createRobot(HOLES[hole]);
  const height = PAPER + 0.02;
  const now = createTrail({ color: ORANGE, width: 1.1, layer: 2, height });
  const before = createTrail({ color: BEFORE, width: 0.8, layer: 1, height });
  /** Close up, the last lap would run in under the sensors. */
  const laps = (shown: boolean) => {
    now.mesh.visible = before.mesh.visible = shown;
  };
  s.world.add(bot.root, before.mesh, now.mesh);
  const fresh = () => begin({ ahead: HOLES[hole] / 100 }, STEER, START);
  let r = fresh();
  const power = (up: boolean) => {
    bot.power(up);
    lamps(bot, up ? r : undefined);
  };
  const settle = () => {
    r = fresh();
    pose(bot, r);
  };
  const near = (): View => {
    const { x, z } = bot.root.position;
    return {
      at: [x + 3, 2.6, z + 2],
      // From the side, so the places read like a ruler.
      from: [0.35, 0.62, 1],
      w: 34,
      h: 19.5,
      tall: { at: [x + 1.4, 3, z + 1], from: [0.4, 0.8, 1], w: 23 },
    };
  };
  const spot = (cm: number, y: number, z: number) =>
    bot.root.localToWorld(new THREE.Vector3(AXLE_X + cm, y, z));

  // A dimension drawn on the paper: axle to sensors, with a thin line out to each.
  const marks = new THREE.Group();
  const stroke = (x: number, z: number) => {
    const o = mesh(box(x, 0.02, z, 0), M.plastic(ORANGE, 0.7));
    o.castShadow = false;
    marks.add(o);
    return o;
  };
  const ruler = stroke(1, 0.16);
  const axle = stroke(0.1, 1.6);
  const tip = stroke(0.1, ASIDE - 2.2);
  bot.root.add(marks);
  let tag: (() => void) | null = null;
  const unmeasure = () => {
    tag?.();
    tag = null;
    marks.visible = false;
  };
  const measure = () => {
    unmeasure();
    const cm = HOLES[hole];
    ruler.scale.x = cm;
    ruler.position.set(AXLE_X + cm / 2, 0.06, ASIDE);
    axle.position.set(AXLE_X, 0.06, ASIDE);
    tip.position.set(AXLE_X + cm, 0.06, 2.8 + (ASIDE - 2.2) / 2);
    tag = s.labels.note({
      id: "cm",
      text: `${cm} cm${tick(cm)}`,
      at: () => spot(cm / 2, 0.1, ASIDE),
      off: [0, 26],
    });
    marks.visible = true;
  };

  const ahead = () => bot.nose.position.x - AXLE_X;
  const nearest = (cm: number) =>
    HOLES.reduce(
      (best, h, i) =>
        Math.abs(h - cm) < Math.abs(HOLES[best] - cm) ? i : best,
      0,
    );
  const offer = () => {
    s.labels.item({
      id: "bar",
      text: about.sensors.title,
      // The end of the bar, which shows under the motor.
      at: () => spot(ahead(), 1.2, 3.4),
      off: () => (s.tall() ? [30, 96] : [64, 78]),
      body: () => bot.nose,
      where: () => `${HOLES[hole]} cm ahead of the wheels`,
      inside: () => String(HOLES[hole]),
      high: PAPER + 1.3,
      card: about.sensors,
      carry: (to) => {
        unmeasure();
        const cm = bot.root.worldToLocal(to.clone()).x - AXLE_X;
        bot.place(Math.max(3.4, Math.min(15.6, cm)));
      },
      drop: (place) => {
        hole = place ? HOLES.indexOf(Number(place)) : nearest(ahead());
        bot.place(HOLES[hole]);
        settle();
        measure();
        guide();
      },
    });
    for (const cm of HOLES) {
      const made = results.get(cm);
      const past =
        made === undefined ? "" : made ? ", a clean lap" : ", failed";
      s.labels.place({
        id: String(cm),
        text: `${cm} cm${tick(cm)}`,
        name: `${cm} cm ahead of the wheels${past}`,
        at: () => spot(cm, 3, 4.9),
        open: () => hole === tried && cm !== HOLES[hole],
        // A little apart, since they are close together in a narrow window.
        off: () => [s.tall() ? (cm - 12) * 3 : 0, -46],
      });
    }
    s.labels.control({
      id: "switch",
      text: () => "Switch on",
      at: () => bot.spot("switch"),
      off: [-90, -70],
      hit: bot.hit("switch"),
      ready: () => hole !== tried,
      press: start,
    });
  };
  const guide = () =>
    hole === tried
      ? s.now(hint, "bar")
      : s.now("Switch on and watch a lap.", "switch");

  /** What came of the last lap stays up while they move the sensors. */
  const ready = (cut = false) => {
    on = parade = false;
    rest = 0;
    s.past();
    s.acts();
    // The way to the finish stays, whatever they try after a clean lap.
    if (clean >= 0) s.solved(celebrate);
    settle();
    power(false);
    laps(false);
    s.labels.clear();
    offer();
    measure();
    guide();
    s.look(near(), { cut });
  };
  const start = () => {
    if (now.count()) before.copy(now);
    now.reset();
    laps(true);
    s.labels.clear();
    unmeasure();
    s.labels.note({
      id: "off",
      text: () => {
        const cm = ((on ? r.off : r.worst) * 100).toFixed(1);
        return on ? `${cm} cm off the line` : `At worst ${cm} cm off`;
      },
      at: () => bot.spot("battery"),
      off: [0, -44],
      bad: () => (on ? r.off : r.worst) > WIDE,
    });
    s.say();
    s.now("Watch how close it stays to the line.");
    s.sound.play("switch");
    power(true);
    s.look(OVERHEAD, { seconds: 1.1 });
    t = -1;
    judge = referee();
    on = true;
    during();
    s.wake();
  };
  const during = () =>
    s.acts(
      { text: "Stop", run: () => ready() },
      {
        text: pace === 1 ? "Play at 2×" : "Play at 1×",
        run: () => {
          pace = 3 - pace;
          during();
        },
      },
    );
  /** One more lap with the camera behind it, to end on. */
  const celebrate = () => {
    on = false;
    rest = 0;
    hole = clean;
    bot.place(HOLES[hole]);
    settle();
    unmeasure();
    s.labels.clear();
    now.reset();
    before.reset();
    power(true);
    parade = !s.calm;
    // Overhead lights the whole track; the camera then comes down to follow.
    s.look(parade ? OVERHEAD : near());
    s.acts({ text: "Try another position", run: () => ready() });
    s.now("Watch it go.");
    s.next();
  };
  const keepBehind = (dt: number) => {
    const { x, y, th } = r.state;
    const [cx, cz] = [x * 100, -y * 100];
    const far = s.tall() ? 50 : 40;
    // Behind it and to the outside of the loop.
    const side = th - 2.45;
    s.chase(
      [cx + Math.cos(th) * 6, 4, cz - Math.sin(th) * 6],
      [cx + Math.cos(side) * far, far * 0.5, cz - Math.sin(side) * far],
      dt,
    );
  };
  const end = (call: Call) => {
    on = false;
    tried = hole;
    const cm = HOLES[hole];
    const worst = `${(r.worst * 100).toFixed(1)} cm`;
    const good = call.is === "clean";
    results.set(cm, good);
    s.acts();
    rest = REST;
    if (good) {
      clean = hole;
      hint = "Move the sensors to another place.";
      s.now("Press Finish, or try another place.");
      return s.say(
        "ok",
        `A clean lap in ${call.t.toFixed(1)} s`,
        `At this speed, ${cm} cm suits this robot: the sensors see each bend in time to turn, and it stays within ${worst} of the line.`,
      );
    }
    hint =
      call.is === "lost"
        ? "Move the sensors further ahead."
        : "Move the sensors closer to the wheels.";
    s.now(hint);
    if (call.is === "lost")
      s.say(
        "bad",
        "It lost the line",
        `Only ${cm} cm ahead, the sensors see each bend too late. The robot turns too far, and every swing is wider than the last.`,
      );
    else
      s.say(
        "plain",
        "It gets round, but cuts the corners",
        `${cm} cm ahead, the sensors stay on the line while the robot swings ${worst} inside the bends. A good lap stays within ${WIDE * 100} cm.`,
      );
  };
  const after = () => {
    const good = tried === clean;
    s.acts({ text: "Move the sensors", run: () => ready(), main: !good });
    if (good) s.solved(celebrate);
  };
  s.run((dt) => {
    if (on) t += dt;
    if (on && t < 0) return true;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) after();
    }
    if (!on && !parade && !moving(r)) return rest > 0;
    if (parade && r.distance > r.track.length) parade = false;
    const time = on ? dt * pace : dt;
    advance(r, time, on || parade);
    pose(bot, r);
    roll(s, bot, r, time);
    lamps(bot, r);
    if (parade) keepBehind(dt);
    if (on) {
      now.add(r.state.x * 100, -r.state.y * 100, r.state.th);
      const call = judge(r, time);
      if (call.is !== "running") end(call);
    }
    return on || parade || rest > 0 || moving(r);
  });
  ready(true);
};
