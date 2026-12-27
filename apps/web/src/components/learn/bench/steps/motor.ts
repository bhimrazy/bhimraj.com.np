import * as THREE from "three";
import {
  BLACK,
  motor as motorDoes,
  MOTOR_BASE,
  RED,
  type Wire,
} from "@/lib/lab/circuit";
import { about, inNumbers } from "../about";
import type { StepScene } from "../bench";
import type { Card } from "../card";
import type { V3 } from "../geo";
import { createLoom, type Port } from "../loom";
import { brain as createBrain } from "../parts/controller";
import { cradle, ttMotor, wheel as createWheel } from "../parts/drive";
import { driver as createDriver } from "../parts/driver";
import { battery, rocker } from "../parts/power";
import { SEAT } from "./driving";

const GREEN = 0x2f8f4e;
/** Paths that keep the fixed wires off the parts; their ends come from the pins. */
const PATHS: Record<string, V3[]> = {
  "bat.+": [[-4.1, 1.1, -5.9]],
  "sw.out": [
    [-4.1, 0.4, 1.2],
    [-2.6, 0.5, 3.6],
    [-0.6, 0.7, 3.9],
  ],
  "bat.-": [
    [-3.6, 1, -7.6],
    [-6, 0.3, -5],
    [-5.8, 0.2, 2.4],
    [-2.4, 0.3, 4.9],
    [0, 0.6, 4.5],
  ],
  "nano.D6": [
    [-7, 3.8, -1],
    [0.4, 3.9, 2.9],
  ],
  "nano.D5": [
    [-6.6, 3.5, -0.8],
    [0.8, 3.5, 3.3],
  ],
};
/** Jerks of the wheel when the driver can't make sense of its signal: when, seconds, and which way. Again and again. */
const JERKS = [
  [0.1, 1],
  [0.5, -0.6],
  [1.2, 0.8],
  [1.5, -0.3],
] as const;
const AGAIN = 2.6;
/** Seconds to see that the wires have moved, before it is switched on. */
const MOVED = 0.5;
/** The two boards, and where each takes the motor's red and black wire. */
const BOARDS = {
  nano: ["nano.D10", "nano.GND"],
  drv: ["drv.OUT3", "drv.OUT4"],
} as const;
type Board = keyof typeof BOARDS;

export const motor: StepScene = (s) => {
  const brain = createBrain(true);
  brain.group.position.set(-9.5, 0, 0);
  const driver = createDriver();
  driver.group.position.set(1.2, 0.35, 0);
  const pack = battery();
  pack.group.position.set(1.4, 0, -7);
  pack.group.rotation.y = Math.PI;
  const gear = ttMotor();
  gear.group.position.y = 4.1;
  const wheel = new THREE.Group();
  wheel.add(createWheel().group);
  wheel.position.set(-0.95, 0, -2.5);
  gear.group.add(wheel);
  const rig = new THREE.Group();
  rig.add(cradle().group, gear.group);
  rig.position.set(12.6, 0, -0.6);
  // Turned part of the way, so the wheel's face shows from the side and from the end of the bench.
  rig.rotation.y = Math.PI * 0.7;
  const power = rocker();
  power.group.position.set(-4.3, 0, -2.2);
  power.group.rotation.y = -Math.PI / 2;
  s.world.add(brain.group, driver.group, pack.group, rig, power.group);

  const parts: Record<string, (pin: string) => Port> = {
    nano: (n) => ({ on: brain.group, pin: brain.pin(n) }),
    drv: (n) => ({ on: driver.group, pin: driver.pins[n] }),
    bat: (n) => ({ on: pack.group, pin: pack.pins[n] }),
    sw: (n) => ({ on: power.group, pin: power.pins[n] }),
    m: (n) => ({ on: gear.group, pin: gear.pins[n] }),
  };
  const port = (id: string) => {
    const [part, pin] = id.split(".");
    return parts[part](pin);
  };
  const loom = createLoom(s.world);
  for (const w of MOTOR_BASE)
    loom.join(port(w.from), port(w.to), w.hex, PATHS[w.from]);
  // A header row hands out a new hole at each call, so take each port once.
  const holes = {
    nano: BOARDS.nano.map(port),
    drv: BOARDS.drv.map(port),
  };
  const groundHole = port("drv.GND");
  const spot = (...ports: Port[]) =>
    ports
      .reduce(
        (sum, { on, pin }) =>
          sum.add(on.localToWorld(new THREE.Vector3(...pin.at))),
        new THREE.Vector3(),
      )
      .divideScalar(ports.length);

  const pair = [
    loom.lead(port("m.a"), RED, { at: [5.6, 0.14, 2.6], dir: [-1, 0.05, 0.2] }),
    loom.lead(port("m.b"), BLACK, {
      at: [5.9, 0.14, 3.5],
      dir: [-1, 0.05, 0.2],
    }),
  ];
  const wires = new THREE.Group();
  wires.add(...pair.map((l) => l.group));
  s.world.add(wires);
  const OUT: V3 = [-4.6, 0.14, 4.9];
  const ground = loom.lead(port("nano.GND2"), GREEN, {
    at: OUT,
    dir: [1, 0.05, 0.1],
  });
  ground.plug(groundHole)(1);

  /** Which board has the motor's wires. */
  let board: Board | null = null;
  let shared = true;
  /** Which way the motor is being driven; 0 when it isn't. */
  let way = 0;
  let speed = 0;
  let on = false;
  let result: ReturnType<typeof motorDoes>["is"] | null = null;
  /** It has turned. */
  let turned = false;
  /** Seen on the microcontroller's pins. */
  let weak = false;
  /** The ground wire can be moved. */
  let offered = false;
  /** Seen without the shared ground. */
  let parted = false;
  /** Seconds it has been on without a shared ground; -1 when it isn't. */
  let unsure = -1;
  let clearNote: (() => void) | null = null;
  /** The controller stays lit through USB, whatever the battery switch says. */
  const glow = (lamp: number, controller = 3) => {
    brain.lamp.emissiveIntensity = controller;
    driver.lamp.emissiveIntensity = lamp;
  };

  const guide = () => {
    if (!board) return s.now("Connect the motor's two wires.", "wires");
    if (!on) return s.now("Switch on and see.", "switch");
    if (result === "overload")
      return s.now("Move the wires to the motor driver.", "wires");
    if (result === "unsteady")
      return s.now("Plug it back in, or press Next.", "ground");
    if (!weak) return s.now("Why not the microcontroller? Try it.", "wires");
    s.now(
      parted
        ? "Press Next to go on."
        : "What does the green wire do? Unplug it.",
      "ground",
    );
  };
  const switchOn = () => {
    const joins: Wire[] = [...MOTOR_BASE];
    if (board)
      for (const [i, from] of ["m.a", "m.b"].entries())
        joins.push({ from, to: BOARDS[board][i], hex: [RED, BLACK][i] });
    if (shared) joins.push({ from: "nano.GND2", to: "drv.GND", hex: GREEN });
    on = true;
    s.sound.play("switch");
    power.set(true);
    glow(3);
    const does = motorDoes(joins, "m");
    result = does.is;
    way = does.is === "turns" ? does.way : 0;
    if (does.is === "unsteady") unsure = 0;
    tell();
    guide();
    s.wake(0.6);
  };
  const connect = (to: Board | null) => {
    board = to;
    for (const [i, l] of pair.entries())
      if (board) s.ease(SEAT, l.plug(holes[board][i]));
      else l.drop();
  };
  const join = (to: boolean) => {
    shared = to;
    if (shared) s.ease(SEAT, ground.plug(groundHole));
    else ground.drop();
  };
  /** Changes the wiring for them and switches on, unless they have changed it again. */
  const show = (to: Board, together = shared) => {
    switchOff();
    if (board !== to) connect(to);
    if (shared !== together) join(together);
    s.ease(
      MOVED,
      (k) =>
        k === 1 && board === to && shared === together && !on && switchOn(),
    );
  };
  /** Also happens by itself as soon as a wire is touched. */
  const switchOff = () => {
    if (!on) return;
    on = false;
    s.acts();
    s.past();
    way = 0;
    unsure = -1;
    clearNote?.();
    clearNote = null;
    power.set(false);
    glow(0);
    s.sound.play("switch");
    guide();
  };
  const note = (text: string, at: () => THREE.Vector3, bad = false) => {
    clearNote = s.labels.note({
      id: "result",
      text,
      at,
      off: [0, -70],
      bad: () => bad,
    });
  };
  const terminal = port("m.a");

  const tell = () => {
    if (result === "overload") {
      glow(3, 0.4);
      note(
        "Needs up to 1,500 mA · pin limit 40 mA",
        () => spot(holes.nano[0]),
        true,
      );
      s.say(
        // Not a mistake when they were asked to look.
        turned ? "plain" : "bad",
        "The wheel doesn't move",
        "The motor needs up to 1,500 mA to start turning. A pin, one of the microcontroller's metal contacts, is rated for 40 mA at most, so this can also damage it.",
      );
      weak = true;
      if (turned)
        s.acts({
          text: "Back to the motor driver",
          main: true,
          run: () => show("drv"),
        });
    } else if (result === "turns") {
      note("Now it turns: about 160 mA", () => spot(terminal));
      s.say(
        "ok",
        turned ? "It turns again" : "It turns",
        parted
          ? "The two boards share a ground again, so the driver can read the pin's signal."
          : "A pin, one of the microcontroller's metal contacts, only sends a signal. The driver answers it by passing the battery's current to the motor.",
      );
      turned = true;
      if (!weak)
        s.acts({
          text: "Try the microcontroller",
          main: true,
          run: () => show("nano"),
        });
      else if (!parted) {
        if (!offered) offerGround();
        s.acts({
          text: "Unplug the green wire",
          main: true,
          run: () => show("drv", false),
        });
      }
    } else if (result === "unsteady") {
      parted = true;
      s.solved();
      s.acts({ text: "Plug it back in", run: () => show("drv", true) });
      s.say(
        "plain",
        "The wheel only shakes",
        "The green wire joined the ground of the two boards: the 0 V that every signal is measured from. Without it, the driver can't tell what the pin is saying.",
      );
    } else
      s.say(
        "bad",
        "Nothing happens",
        "The motor's wires are loose, so no current can flow through it.",
      );
  };

  s.labels.item({
    id: "wires",
    text: "Motor wires",
    at: () => {
      const [a, b] = pair.map((l) => (board ? l.middle() : l.tip()));
      return a.lerp(b, 0.5);
    },
    off: () => (s.tall() ? [70, board ? 40 : -40] : [10, 46]),
    body: () => wires,
    where: () => (board ? `on the ${boardName(board)}` : "loose"),
    inside: () => board,
    high: 2.4,
    fits: () => Object.keys(BOARDS),
    card: about.wire,
    onto: {
      [about.controller.title]: { place: "nano" },
      [about.driver.title]: { place: "drv" },
      [about.battery.title]: {
        why: "On the battery it couldn't be controlled.",
      },
    },
    carry(to) {
      switchOff();
      for (const [i, l] of pair.entries())
        l.carry(to.clone().add(new THREE.Vector3(0, 0, i ? 0.5 : -0.5)));
    },
    drop(place) {
      switchOff();
      connect(place as Board | null);
      guide();
    },
  });
  const boardName = (id: Board) =>
    (id === "nano" ? about.controller : about.driver).title.toLowerCase();
  s.labels.place({
    id: "nano",
    text: about.controller.title,
    off: [0, -58],
    at: () => spot(...holes.nano),
    open: () => board === null,
  });
  s.labels.place({
    id: "drv",
    text: about.driver.title,
    off: [20, 56],
    at: () => spot(...holes.drv),
    open: () => board === null,
  });

  const nameGround = s.labels.tag({
    id: "about-ground",
    text: about.ground.title,
    tone: "quiet",
    at: ground.middle,
    off: [0, 40],
    body: () => ground.group,
    card: () => about.ground,
  });
  /** It comes up once both boards have been tried: one thing at a time. */
  const offerGround = () => {
    offered = true;
    nameGround();
    s.labels.item({
      id: "ground",
      text: "Green ground wire",
      dot: "#38a85c",
      at: () => (shared ? ground.middle() : ground.tip()),
      off: [0, 40],
      body: () => ground.group,
      where: () => (shared ? "joining the two boards" : "unplugged"),
      inside: () => (shared ? "shared" : "out"),
      high: 2.4,
      fits: () => ["shared", "out"],
      card: about.ground,
      carry(to) {
        switchOff();
        ground.carry(to);
      },
      drop(place) {
        switchOff();
        join(place === "shared");
        guide();
      },
    });
    s.labels.place({
      id: "shared",
      text: "Driver's ground",
      off: [-30, 60],
      at: () => spot(groundHole),
    });
    s.labels.place({
      id: "out",
      text: "Put it here",
      off: [0, 44],
      at: () => new THREE.Vector3(...OUT),
    });
  };

  s.labels.control({
    id: "switch",
    text: () => (on ? "Switch off" : "Switch on"),
    at: () => power.group.localToWorld(new THREE.Vector3(0, 1.3, 0)),
    off: [-30, -56],
    body: () => power.group,
    ready: () => !on && board !== null,
    press: () => (on ? switchOff() : switchOn()),
  });
  const named = (
    card: Card,
    body: THREE.Object3D,
    at: V3,
    off: [number, number],
    tone?: "quiet",
  ) =>
    s.labels.tag({
      id: card.title,
      text: card.title,
      tone,
      at: () => body.localToWorld(new THREE.Vector3(...at)),
      off,
      body: () => body,
      card: () => card,
    });
  // The two the question is about.
  named(inNumbers.controller, brain.group, [0, 1.6, 0], [-30, -70]);
  named(about.driver, driver.group, [-1.6, 0.2, 1.6], [-4, 40]);
  named(about.battery, pack.group, [0, 1.8, 0], [30, -40], "quiet");
  named(inNumbers.motor, gear.group, [0, 1, 0], [0, -80], "quiet");
  glow(0);
  guide();
  s.look(
    {
      at: [2.4, 1.6, -0.6],
      from: [0.02, 0.8, 1],
      w: 39,
      h: 19,
      tall: { at: [1.2, 1.4, -1.6], from: [-1, 1.25, 0.14], w: 19.5, h: 28 },
    },
    { cut: true },
  );
  s.run((dt) => {
    if (unsure >= 0) unsure = (unsure + dt) % AGAIN;
    const jerk = JERKS.find(([at]) => unsure >= at && unsure < at + 0.09);
    const aim = way * 11 + (jerk ? jerk[1] * 14 : 0);
    speed += (aim - speed) * (1 - Math.exp(-dt / (jerk ? 0.05 : 0.12)));
    gear.shaft.rotation.z += speed * dt;
    wheel.rotation.z += speed * dt;
    s.sound.motors(speed);
    return way !== 0 || Math.abs(speed) > 0.02 || unsure >= 0;
  });
};
