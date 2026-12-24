import * as THREE from "three";
import {
  BLACK,
  MOTOR_BASE,
  motor as motorDoes,
  plug as plugLead,
  RED,
  type Wire,
} from "@/lib/lab/circuit";
import { about } from "../about";
import type { StepScene } from "../bench";
import type { Card } from "../card";
import type { V3 } from "../geo";
import { createLoom, type Port } from "../loom";
import { brain as createBrain } from "../parts/controller";
import { cradle, wheel as createWheel, ttMotor } from "../parts/drive";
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
/** Jerks of the wheel when the driver can't make sense of its signal: when, seconds, and which way. */
const JERKS = [
  [0.1, 1],
  [0.5, -0.6],
  [1.2, 0.8],
  [1.5, -0.3],
] as const;
const MOTOR_CAN_GO = ["nano.D10", "nano.GND", "drv.OUT3", "drv.OUT4"];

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

  type Offset = [number, number];
  type Hole = { port: Port; text: string; off: Offset };
  const hole = (id: string, text: string, off: Offset) =>
    // A header row hands out a new hole at each call, so take each port once.
    [id, { port: port(id), text, off }] as const;
  const holes: Record<string, Hole> = Object.fromEntries([
    hole("nano.D10", "Pin D10", [-20, -58]),
    hole("nano.GND", "Ground pin", [-20, 56]),
    hole("drv.OUT3", "Output 3", [34, 58]),
    hole("drv.OUT4", "Output 4", [50, -64]),
    hole("drv.GND", "Driver ground", [-30, 60]),
  ]);
  const spot = ({ on, pin }: Port) =>
    on.localToWorld(new THREE.Vector3(...pin.at));

  const lead = (
    id: string,
    text: string,
    hex: number,
    dot: string,
    rest: { at: V3; dir: V3 },
    fits: string[],
    card: Card,
  ) => ({
    id,
    text,
    hex,
    dot,
    fits,
    card,
    to: "",
    wire: loom.lead(port(id), hex, rest),
  });
  type Lead = ReturnType<typeof lead>;
  const leads: Lead[] = [
    lead(
      "m.a",
      "Red lead",
      RED,
      "#e0342f",
      { at: [5.6, 0.14, 2.6], dir: [-1, 0.05, 0.25] },
      MOTOR_CAN_GO,
      { ...about.lead, title: "Red lead" },
    ),
    lead(
      "m.b",
      "Black lead",
      BLACK,
      "#1a1a1c",
      { at: [6.2, 0.14, 4.4], dir: [-1, 0.05, 0.3] },
      MOTOR_CAN_GO,
      { ...about.lead, title: "Black lead" },
    ),
    lead(
      "nano.GND",
      "Ground wire",
      GREEN,
      "#38a85c",
      { at: [-5.2, 0.14, 4.6], dir: [1, 0.05, 0.1] },
      ["drv.GND"],
      about.ground,
    ),
  ];
  const [red, black, ground] = leads;

  /** Which way the motor is being driven; 0 when it isn't. */
  let way = 0;
  let speed = 0;
  let on = false;
  /** Seconds since it was switched on without a shared ground. */
  let unsure = Number.POSITIVE_INFINITY;
  let clearFault: (() => void) | null = null;
  /** The controller stays lit through USB, whatever the battery switch says. */
  const glow = (board: number, controller = 3) => {
    brain.lamp.emissiveIntensity = controller;
    driver.lamp.emissiveIntensity = board;
  };
  let result: ReturnType<typeof motorDoes>["is"] | null = null;
  const switchOn = () => {
    const wires: Wire[] = [
      ...MOTOR_BASE,
      ...leads
        .filter((l) => l.to)
        .map((l) => ({ from: l.id, to: l.to, hex: l.hex })),
    ];
    on = true;
    s.sound.play("switch");
    power.set(true);
    glow(3);
    const does = motorDoes(wires, "m");
    result = does.is;
    if (does.is === "turns") {
      way = does.way;
      s.solved();
    }
    if (does.is === "unsteady" && !s.calm) unsure = 0;
    tell(does);
    guide();
    s.wake(0.6);
  };
  /** Also happens by itself as soon as a wire is touched. */
  const switchOff = () => {
    if (!on) return;
    on = false;
    way = 0;
    unsure = Number.POSITIVE_INFINITY;
    clearFault?.();
    clearFault = null;
    power.set(false);
    glow(0);
    s.sound.play("switch");
    s.say();
    guide();
  };
  const LEADS = [red.id, black.id];
  /** The motor's own leads that aren't in yet. The ground wire comes up once it is missed. */
  const loose = () => [red, black].filter((l) => !l.to).map((l) => l.id);
  const guide = () => {
    const left = loose();
    if (!on && left.length === 2)
      s.now("Plug in the motor's red and black leads.", ...left);
    else if (!on && left.length === 1) s.now("Now the other lead.", ...left);
    else if (!on) s.now("Switch on.", "switch");
    else if (result === "open") s.now("Plug in the loose lead.", ...left);
    else if (result === "unsteady")
      s.now("Plug the green wire into the driver.", ground.id);
    else if (result === "turns")
      s.now("Go on, or swap the two leads and see.", ...LEADS);
    else if (result === "overload")
      s.now("Too much for a pin. Try the motor driver.", ...LEADS);
    else s.now("Put both leads on the motor driver.", ...LEADS);
  };

  const warn = (text: string) => {
    glow(3, 0.4);
    const at = () => spot(holes["nano.D10"].port);
    clearFault = s.labels.note({ id: "hot", text, at, off: [0, -70] }, "bad");
  };
  const tell = (does: ReturnType<typeof motorDoes>) => {
    if (does.is === "overload") {
      warn("Far over the pin's 40 mA limit");
      s.say(
        "bad",
        "The wheel doesn't move",
        "A pin can give 40 mA at the very most. This motor wants several times that before it starts to turn.",
      );
    } else if (does.is === "backfeed") {
      warn("Battery voltage on a 5 V pin");
      s.say(
        "bad",
        "The wheel doesn't move",
        "The driver's output is at battery voltage, and it is pushing back into a pin made for 5 V. That can damage the microcontroller.",
      );
    } else if (does.is === "turns") {
      const both = [red, black].every((l) => l.to.startsWith("drv"));
      s.say(
        "ok",
        "It turns",
        both
          ? "The pin only sends a signal. The driver sends the battery's current. The green ground wire lets the driver read that signal."
          : "The driver passes the battery's current to the motor, and it returns through ground. Wired like this it can only ever turn one way.",
      );
    } else if (does.is === "unsteady") {
      clearFault = s.labels.blame("nano.GND");
      s.say(
        "bad",
        "You can't count on it",
        "The two boards don't share a ground, so the driver can't read the pin's signal. A real motor may twitch, run or sit still.",
      );
    } else {
      clearFault = s.labels.blame(...(does.is === "open" ? loose() : LEADS));
      s.say("bad", "Nothing happens", why(does));
    }
  };
  const why = (does: ReturnType<typeof motorDoes>) => {
    if (does.is === "open")
      return "Current needs a way out and a way back, and a lead is still loose.";
    if (does.is === "nothing" && does.why === "same-point")
      return "Both leads are on the same point, so there is no voltage across the motor.";
    return "Both leads are at 0 V, so nothing pushes current through the motor.";
  };

  const plug = (lead: Lead, hole: string) => {
    const at = plugLead(
      Object.fromEntries(leads.map((l) => [l.id, l.to])),
      lead.id,
      hole,
    );
    for (const l of leads) {
      if (l !== lead && l.to === at[l.id]) continue;
      l.to = at[l.id];
      if (l.to) s.ease(SEAT, l.wire.plug(holes[l.to].port));
      else l.wire.drop();
    }
    guide();
  };
  for (const l of leads)
    s.labels.item({
      id: l.id,
      text: l.text,
      dot: l.dot,
      // Plugged in, the label moves along the wire, off what it is plugged into.
      at: () => (l.to ? l.wire.middle() : l.wire.tip()),
      off: () => {
        if (l === ground || !s.tall()) return [0, 40];
        // Clear of the driver below, or of the wheel above.
        if (l.to) return l === red ? [92, 24] : [92, 62];
        return l === red ? [56, -66] : [46, -28];
      },
      body: () => l.wire.group,
      where: () => (l.to ? `in ${holes[l.to].text}` : "loose"),
      inside: () => l.to || null,
      high: 2.4,
      fits: l.fits,
      card: l.card,
      // `to` stays until the drop, so two leads can trade places.
      carry: (to) => {
        switchOff();
        l.wire.carry(to);
      },
      drop: (place) => {
        switchOff();
        if (place) return plug(l, place);
        l.to = "";
        l.wire.drop();
        guide();
      },
    });
  for (const [id, h] of Object.entries(holes))
    s.labels.place({
      id,
      text: h.text,
      off: h.off,
      at: () => spot(h.port),
      full: () => leads.some((l) => l.to === id),
    });
  s.labels.control({
    id: "switch",
    text: () => (on ? "Switch off" : "Switch on"),
    at: () => power.group.localToWorld(new THREE.Vector3(0, 1.3, 0)),
    off: [-30, -56],
    body: () => power.group,
    ready: () => !on && !!red.to && !!black.to,
    press: () => (on ? switchOff() : switchOn()),
  });
  const named = (
    id: "controller" | "driver" | "battery" | "motor",
    body: THREE.Object3D,
    at: V3,
    off: Offset | (() => Offset),
  ) =>
    s.labels.tag({
      id,
      text: about[id].title,
      at: () => body.localToWorld(new THREE.Vector3(...at)),
      off,
      body: () => body,
      card: () => about[id],
    });
  named("controller", brain.group, [0, 1.6, 0], [-30, -70]);
  named("driver", driver.group, [-1.6, 0.2, 1.6], () =>
    s.tall() ? [-4, 30] : [-14, 56],
  );
  named("battery", pack.group, [0, 1.8, 0], [30, -40]);
  named("motor", gear.group, [0, 1, 0], [0, -80]);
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
    unsure += dt;
    const jerk = JERKS.find(([at]) => unsure >= at && unsure < at + 0.09);
    const aim = way * 11 + (jerk ? jerk[1] * 14 : 0);
    speed += (aim - speed) * (1 - Math.exp(-dt / (jerk ? 0.05 : 0.12)));
    gear.shaft.rotation.z += speed * dt;
    wheel.rotation.z += speed * dt;
    s.sound.motors(speed);
    return way !== 0 || Math.abs(speed) > 0.02 || unsure < 2;
  });
};
