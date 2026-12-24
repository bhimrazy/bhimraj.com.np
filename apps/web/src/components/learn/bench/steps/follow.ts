import * as THREE from "three";
import { advance, begin, type Call, referee, STEER } from "@/lib/lab/run";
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
  OVERHEAD,
  PAPER,
  pose,
  roll,
  START,
} from "./driving";

/** Where the sensors bolt on, in cm ahead of the wheels. The first is too close. */
const HOLES = [4, 6, 8, 10, 15];
const [NOW, BEFORE] = [0xb45309, 0x857b68];
const ASIDE = 8.6;

export const follow: StepScene = (s) => {
  s.world.add(createTrack(line).translateY(PAPER));
  let hole = 0;
  /** The hole of the last clean lap. */
  let clean = -1;
  /** The hole of the last lap, whatever came of it. */
  let tried = -1;
  let pace = 1;
  let parade = false;
  let on = false;
  let t = 0;
  let judge = referee();
  const bot = createRobot(HOLES[hole]);
  const height = PAPER + 0.02;
  const now = createTrail({ color: NOW, width: 1.1, layer: 2, height });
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
      from: [0.72, 0.56, 1],
      w: 34,
      h: 19.5,
      tall: { at: [x + 2.4, 3, z + 1], from: [1, 0.8, 0.8], w: 25 },
    };
  };
  const spot = (cm: number, y: number, z: number) =>
    bot.root.localToWorld(new THREE.Vector3(AXLE_X + cm, y, z));

  // A dimension drawn on the paper: axle to sensors, with a thin line out to each.
  const marks = new THREE.Group();
  const stroke = (x: number, z: number) => {
    const o = mesh(box(x, 0.02, z, 0), M.plastic(NOW, 0.7));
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
      text: `${cm} cm`,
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
      at: () => spot(ahead(), 2.4, 3),
      off: [64, 78],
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
    for (const [i, cm] of HOLES.entries())
      s.labels.place({
        id: String(cm),
        // Side by side they read as a ruler.
        text: cm === HOLES[HOLES.length - 1] ? `${cm} cm` : String(cm),
        name: `${cm} cm`,
        at: () => spot(cm, 3, 4.9),
        // One row, but in a tall window they would run together.
        off: () => [0, i % 2 && s.tall() ? -78 : -46],
        full: () => i === hole,
      });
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
      ? s.now("Drag the IR sensors to another hole.", "bar")
      : s.now("Switch on and watch a lap.", "switch");

  const ready = (cut = false) => {
    on = parade = false;
    s.say();
    s.acts();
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
    tried = hole;
    s.labels.clear();
    unmeasure();
    s.say();
    s.now("Watch where it leaves the line.");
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
        text: pace === 1 ? "Twice as fast" : "Normal speed",
        run: () => {
          pace = 3 - pace;
          during();
        },
      },
    );
  /** One more lap with the camera behind it, to end on. */
  const celebrate = () => {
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
  const follow = (dt: number) => {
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
    const cm = HOLES[hole];
    const worst = `${(r.worst * 100).toFixed(1)} cm`;
    s.acts({ text: "Move the sensors", run: () => ready() });
    if (call.is === "clean") {
      clean = hole;
      s.solved(celebrate);
      s.now("Finish, or try the other holes.");
      return s.say(
        "ok",
        `A clean lap in ${call.t.toFixed(1)} s`,
        `${cm} cm ahead is early enough to turn in time, and close enough to stay within ${worst} of the line.`,
      );
    }
    s.now("Go back and move the sensors.");
    if (call.is === "lost")
      s.say(
        "bad",
        "It lost the line",
        `At this speed ${cm} cm is too close. The robot sees each bend late and turns too far, so every swing is wider than the last.`,
      );
    else
      s.say(
        "bad",
        "It gets round, but cuts the corners",
        `${cm} cm out front, the sensors stay on the line while the wheels swing ${worst} inside it.`,
      );
  };
  s.run((dt) => {
    if (on) t += dt;
    if (on && t < 0) return true;
    if (!on && !parade && !moving(r)) return false;
    if (parade && r.distance > r.track.length) parade = false;
    const time = on ? dt * pace : dt;
    advance(r, time, on || parade);
    pose(bot, r);
    roll(s, bot, r, time);
    lamps(bot, r);
    if (parade) follow(dt);
    if (on) {
      now.add(r.state.x * 100, -r.state.y * 100, r.state.th);
      const call = judge(r, time);
      if (call.is !== "running") end(call);
    }
    return on || parade || moving(r);
  });
  ready(true);
};
