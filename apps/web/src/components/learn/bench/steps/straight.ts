import * as THREE from "three";
import { BLACK, forward, plug, RED, ROBOT } from "@/lib/lab/circuit";
import { advance, begin, type Run } from "@/lib/lab/run";
import { about } from "../about";
import type { StepScene } from "../bench";
import type { View } from "../camera";
import type { V3 } from "../geo";
import { around, createRobot } from "../robot";
import { createTrail } from "../trail";
import { moving, pose, roll, SEAT } from "./driving";

/** Room on the floor for the three guesses. */
const GUESSING: View = {
  at: [1, 2, -3],
  from: [0.2, 0.9, -1],
  w: 50,
  h: 28,
  tall: { at: [1, 3, -2], from: [0.1, 1.2, -1], w: 36 },
};
const NEAR: View = {
  at: [1.4, 4.4, -1.5],
  from: [0.2, 0.8, -1],
  w: 32,
  h: 19,
  tall: { at: [5.2, 4.6, -0.6], from: [0.1, 1.1, -1], w: 28 },
};
/** From where the robot starts to where it stops, wheels and wires included. */
const STRAIGHT: View = {
  at: [24, 2, 0],
  from: [-0.16, 0.66, 1],
  fit: [-13, 64].flatMap((x): V3[] => [
    [x, 0, 9],
    [x, 0, -9],
    [x, 13, 9],
    [x, 13, -9],
  ]),
  tall: { at: [22, 2, 0], from: [-1, 1, 0.42] },
};
const SPIN: View = {
  at: [0, 3, 0],
  from: [-0.1, 0.8, 1],
  w: 48,
  h: 30,
  tall: { w: 34 },
};
const LEADS = [
  {
    id: "left.a",
    text: "Red lead",
    hex: RED,
    dot: "#e0342f",
    off: [-120, 150],
  },
  {
    id: "left.b",
    text: "Black lead",
    hex: BLACK,
    dot: "#1a1a1c",
    off: [10, 150],
  },
] as const;
const OUTPUTS = [
  { id: "drv.OUT1", text: "Output 1", off: [-70, 60] },
  { id: "drv.OUT2", text: "Output 2", off: [70, 60] },
] as const;
type LeadId = (typeof LEADS)[number]["id"];
/** Where it would go, on the floor. The robot faces x, which is to the left. */
const GUESSES = [
  { id: "straight", text: "← Drives straight", at: [18, 0, -1] },
  { id: "spin", text: "Spins on the spot", at: [1, 0, -13] },
  { id: "back", text: "Drives backwards →", at: [-16, 0, -1] },
] as const;
/** Tyre marks on wood, well short of the black of the line; and how far a wheel is from the middle. */
const [TRACK, WHEEL] = [0x7d5a3a, 6.55];
/** Seconds the motors get when it spins. */
const SPINNING = 3;

export const straight: StepScene = (s) => {
  const bot = createRobot(8, (w) => w.from.startsWith("left"));
  const tracks = [-WHEEL, WHEEL].map((side) => ({
    side,
    trail: createTrail({ color: TRACK, width: 1, layer: 1, height: 0.03 }),
  }));
  s.world.add(bot.root, ...tracks.map(({ trail }) => trail.mesh));
  const fixed = ROBOT.filter((w) => !w.from.startsWith("left"));
  let to: Record<string, string> = {
    "left.a": "drv.OUT1",
    "left.b": "drv.OUT2",
  };
  const wire = (k: number) => {
    const { id, hex } = LEADS[k];
    const rest = { at: [2, 6, -8], dir: [0, 0, -1] } as const;
    const lead = bot.loom.lead(
      bot.port(id),
      hex,
      { at: [...rest.at], dir: [...rest.dir] },
      () => around(-1, k),
    );
    lead.plug(bot.port(to[id]))(1);
    return lead;
  };
  const leads = { "left.a": wire(0), "left.b": wire(1) };

  let r: Run;
  const ways = () => {
    const wires = [
      ...fixed,
      ...LEADS.map(({ id, hex }) => ({ from: id, to: to[id], hex })),
    ];
    return [forward(wires, "left"), forward(wires, "right")] as [1, 1];
  };
  const matched = () => ways()[0] === ways()[1];
  const park = () => {
    s.run(null);
    r = begin({}, { kind: "open", duty: [0, 0] });
    pose(bot, r, 0);
    bot.power(false);
    for (const { trail } of tracks) trail.reset();
    s.acts();
  };

  const ask = () => {
    park();
    s.look(GUESSING, { cut: true });
    for (const { id, text, at } of GUESSES)
      s.labels.control({
        id,
        text: () => text,
        at: () => new THREE.Vector3(...at),
        off: [0, 0],
        press: () => drive(id),
      });
    s.now("Guess what it will do. Tap one.", ...GUESSES.map(({ id }) => id));
  };

  const guide = () =>
    matched()
      ? s.now("Switch on.", "switch")
      : s.now("Move a lead to the other output.", ...LEADS.map(({ id }) => id));
  const swap = (id: LeadId, place: string | null) => {
    if (place && place !== to[id]) {
      const other = id === "left.a" ? "left.b" : "left.a";
      to = plug(to, id, place);
      s.ease(SEAT, leads[other].plug(bot.port(to[other])));
    }
    s.ease(SEAT, leads[id].plug(bot.port(to[id])));
    guide();
  };
  const wiring = () => {
    park();
    s.say();
    s.look(NEAR);
    for (const { id, text, dot, off } of LEADS)
      s.labels.item({
        id,
        text,
        dot,
        at: leads[id].tip,
        off: [...off],
        body: () => leads[id].group,
        where: () =>
          `in ${OUTPUTS.find((o) => o.id === to[id])?.text.toLowerCase()}`,
        inside: () => to[id],
        high: 6.5,
        card: { ...about.lead, title: text },
        carry: leads[id].carry,
        drop: (place) => swap(id, place),
      });
    for (const { id, text, off } of OUTPUTS)
      s.labels.place({
        id,
        text,
        off: [...off],
        full: () => true,
        at: () => {
          const { on, pin } = bot.port(id);
          return on.localToWorld(new THREE.Vector3(...pin.at));
        },
      });
    s.labels.control({
      id: "switch",
      text: () => "Switch on",
      at: () => bot.spot("switch"),
      off: [110, -40],
      hit: bot.hit("switch"),
      ready: matched,
      press: () => drive(),
    });
    s.labels.tag({
      id: "driver",
      text: about.driver.title,
      at: () => bot.spot("driver"),
      off: [-40, -96],
      hit: bot.hit("driver"),
      card: () => about.driver,
    });
    guide();
  };

  const drive = (guess = "") => {
    s.labels.clear();
    s.say();
    s.acts();
    s.now("Watch the wheels.");
    bot.power(true);
    s.sound.play("switch");
    r = begin({ polarity: ways() }, { kind: "open", duty: [0.65, 0.65] });
    const good = matched();
    const seconds = good ? 1.5 : SPINNING;
    s.look(good ? STRAIGHT : SPIN, { seconds: 0.8 });
    // The camera gets there first, then the robot moves.
    let t = -0.7;
    let told = false;
    s.run((dt) => {
      t += dt;
      if (t > 0) {
        advance(r, dt, t < seconds && r.state.x < 0.45);
        pose(bot, r, 0);
        roll(s, bot, r, dt);
        const { x, y, th } = r.state;
        for (const { side, trail } of tracks)
          trail.add(
            x * 100 + Math.sin(th) * side,
            -y * 100 + Math.cos(th) * side,
            th,
          );
      }
      if (!told && t > seconds) {
        told = true;
        tell(good, guess);
      }
      return t < seconds + 0.1 || moving(r);
    });
  };
  const tell = (good: boolean, guess: string) => {
    s.acts({ text: "Back to the wiring", run: wiring });
    if (good) {
      s.solved();
      s.now("Go on to the line.");
      return s.say(
        "ok",
        "It drives straight",
        "The motors face opposite ways, so one needs its leads swapped. Real motors still drift a little, so it needs sensors.",
      );
    }
    s.now("Go back and change the wiring.");
    s.say(
      guess === "spin" ? "ok" : "bad",
      guess === "spin"
        ? "You called it: it spins on the spot"
        : "It spins on the spot",
      "Both motors turn the same way, but they face opposite ways, so one wheel rolls forward and the other back.",
    );
  };
  ask();
};
