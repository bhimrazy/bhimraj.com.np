import * as THREE from "three";
import { LED, LED_CIRCUIT, ledCurrent, ledTakes } from "@/lib/lab/circuit";
import { ohms } from "@/lib/lab/resistor";
import { about, resistorCard } from "../about";
import type { StepScene } from "../bench";
import { box, mesh, weld } from "../geo";
import { createLoom, type Port } from "../loom";
import { M } from "../materials";
import {
  breadboard,
  breadboardHole,
  brain as createBrain,
} from "../parts/controller";
import { led as createLed } from "../parts/led";
import { resistor } from "../parts/resistor";
import { createSmoke } from "../smoke";
import { SEAT } from "./driving";

const CHOICES = [10, 47, 220, 1000, 10000];
const SUPPLY = 5;

// Breadboard holes are 2.54 mm apart.
const column = (n: number) => n * 0.254;
const row = (n: number) => 0.381 + n * 0.254;
/** The resistor's middle. Column 0 joins it to the LED's long leg; column 1 joins the short leg to ground. */
const GAP = [column(-2.5), row(2)] as const;
const BULB = [column(0.5), row(1)] as const;
const SEATED = 2.15;
const TAPE = { x: -0.4, z: 4.5 };
/** The controller stands end on, so its USB plug is beside the resistors. */
const BRAIN = { x: -6.7, z: -0.6 };
/** How far the USB plug is pulled out, cm. */
const PULLED = 1.3;
/** The plug's middle when it is in. */
const PLUG = { x: BRAIN.x - 0.13, z: BRAIN.z + 3.35 };

export const led: StepScene = (s) => {
  const board = breadboard().group;
  const brain = createBrain(true);
  brain.group.position.set(BRAIN.x, 0, BRAIN.z);
  brain.group.rotation.y = Math.PI / 2;
  s.world.add(board, brain.group);
  const loom = createLoom(s.world);
  const ports: Record<string, Port> = {
    "nano.5V": { on: brain.group, pin: brain.pin("5V") },
    "nano.GND": { on: brain.group, pin: brain.pin("GND") },
    "bb.r": { on: board, pin: breadboardHole(-5, 1) },
    "bb.k": { on: board, pin: breadboardHole(1, 0) },
  };
  for (const w of LED_CIRCUIT)
    loom.join(
      ports[w.from],
      ports[w.to],
      w.hex,
      w.to === "bb.r"
        ? [
            [-4.9, 2.8, -1.2],
            [-2.6, 2.9, 0.1],
          ]
        : [
            [-4.7, 3.3, -2.3],
            [-1.2, 3.6, -1.1],
          ],
    );

  const tape = new THREE.Group();
  for (const side of [-1.75, 1.75])
    tape.add(
      mesh(box(6.6, 0.05, 0.6, 0), M.plastic(0xe9e2d2, 0.8), [
        TAPE.x,
        0.1,
        TAPE.z + side,
      ]),
    );
  s.world.add(weld(tape));

  let bulb = createLed();
  /** The long leg faces the 5 V side. */
  let right = true;
  let seated = -1;
  /** The USB plug is in, or on its way. */
  let on = false;
  let flips = 0;
  let current = 0;
  let hot = 0;
  let dead = false;
  /** It has lit properly, so what else changes it can come up. */
  let lit = false;
  let puff: ReturnType<typeof createSmoke> | null = null;
  let ash: THREE.Object3D | null = null;
  /** The resistor that burned the LED. */
  let culprit = -1;

  const plant = () => {
    // Ends a turn still under way.
    flips++;
    bulb.group.position.set(BULB[0], SEATED, BULB[1]);
    bulb.group.rotation.y = right ? Math.PI : 0;
    s.world.add(bulb.group);
  };
  /** Lifts it out, so its long leg shows, turns it and puts it back. */
  const flip = () => {
    unplug();
    right = !right;
    const mine = ++flips;
    const from = bulb.group.rotation.y;
    const to = right ? Math.PI : 0;
    s.ease(0.9, (k) => {
      if (mine !== flips) return;
      const turn = THREE.MathUtils.smoothstep(k, 0.3, 0.7);
      const up =
        THREE.MathUtils.smoothstep(k, 0, 0.3) -
        THREE.MathUtils.smoothstep(k, 0.7, 1);
      bulb.group.rotation.y = from + (to - from) * turn;
      bulb.group.position.y = SEATED + 1.9 * up;
      if (k === 1) s.sound.play("seat");
    });
    legs();
    guide();
  };
  const shine = (mA: number) => {
    const v = (mA / LED.rated) ** 0.55;
    bulb.glow(v);
    s.expose(1 - 0.42 * Math.min(1, v / 2));
  };
  plant();

  const atBulb = () => new THREE.Vector3(BULB[0], 2.9, BULB[1]);
  const atGap = () => new THREE.Vector3(GAP[0], 0.9, GAP[1]);
  let unmark: (() => void) | null = null;
  /** Writes the result on the part it happened to. */
  const mark = (text: string, bad = false, at = atBulb) => {
    unmark?.();
    unmark = s.labels.note(
      { id: "result", text, at, off: [20, -78] },
      bad ? "bad" : undefined,
    );
  };
  let unleg: (() => void) | null = null;
  /** From outside, an LED the wrong way round looks like any other. */
  const legs = () => {
    unleg?.();
    unleg = right
      ? null
      : s.labels.note({
          id: "legs",
          text: "Long leg on the − side",
          at: () => new THREE.Vector3(BULB[0], 1.5, BULB[1]),
          off: [104, 28],
        });
  };

  // The resistor that is in the board is a second model, with its legs bent.
  const fitted = new THREE.Group();
  s.world.add(fitted);
  const unfit = () => {
    for (const o of [...fitted.children]) s.free(o);
  };
  const set = CHOICES.map((value, i) => {
    const { group } = resistor(value, false, 2);
    const rest = () => {
      group.position.set(TAPE.x + (i - 2) * 1.25, 0.22, TAPE.z);
      group.rotation.set(0, Math.PI / 2, 0);
    };
    rest();
    s.world.add(group);
    return { value, group, rest };
  });
  const out = () => {
    if (seated < 0) return;
    set[seated].group.visible = true;
    set[seated].rest();
    unfit();
    seated = -1;
  };
  const seat = (i: number) => {
    if (seated !== i) out();
    seated = i;
    const { value, group } = set[i];
    group.visible = false;
    unfit();
    const bent = resistor(value, true).group;
    bent.position.set(GAP[0], 1.2, GAP[1]);
    fitted.add(bent);
    s.ease(SEAT, (k) => fitted.position.setY(0.6 * (1 - k * k)));
  };

  const RESISTORS = CHOICES.map((_, i) => `r${i}`);
  const guide = () => {
    if (dead) return s.now("Fit a new LED, then a bigger resistor.", "fresh");
    if (!on)
      return seated < 0
        ? s.now("Drag a resistor onto the ring.", ...RESISTORS)
        : s.now("Plug in the USB cable.", "usb");
    if (seated < 0) return s.now("Put a resistor in the gap.", ...RESISTORS);
    if (!right) return s.now("Tap the LED and turn it back round.", "led");
    const takes = ledTakes(current);
    if (takes === "faint")
      return s.now("Try a smaller resistor.", ...RESISTORS);
    if (takes === "over") return s.now("Try a bigger resistor.", ...RESISTORS);
    if (takes === "dim")
      return s.now("Go on, or try for a brighter one.", ...RESISTORS);
    if (takes === "bright")
      s.now("Go on, or tap the LED and turn it round.", "led");
  };

  /** How far out the plug is, cm. */
  let gap = PULLED;
  const slide = (cm: number) => {
    gap = cm;
    brain.cable.position.x = -cm;
    brain.lamp.emissiveIntensity = on && cm < 0.05 ? 3 : 0;
  };
  slide(PULLED);
  const plugIn = () => {
    if (on || dead) return;
    on = true;
    const from = gap;
    s.ease(0.15, (k) => {
      if (!on) return;
      slide(from * (1 - k));
      if (k === 1) powered();
    });
  };
  /** Also happens by itself as soon as a part is touched. */
  const unplug = (cm = PULLED) => {
    if (!on || dead) return;
    on = false;
    unmark?.();
    unmark = null;
    s.sound.play("unplug");
    slide(cm);
    current = 0;
    shine(0);
    s.say();
    guide();
  };
  const powered = () => {
    s.sound.play("plug");
    hot = 0;
    current = seated < 0 ? 0 : ledCurrent(CHOICES[seated], SUPPLY, right);
    s.ease(SEAT, (k) => on && !dead && shine(current * k));
    tell();
    guide();
  };
  const milliamps = () =>
    `${current < LED.rated ? Number(current.toFixed(1)) : Math.round(current)} mA`;
  const tell = () => {
    if (seated < 0) {
      mark("Gap", true, atGap);
      return s.say(
        "bad",
        "Nothing lights",
        "There's a gap in the circuit, so no current can flow round it.",
      );
    }
    const takes = ledTakes(current);
    if (takes === "dark")
      return s.say(
        "bad",
        "Nothing lights",
        "Current goes through an LED one way only, and its long leg is on the −\u00a0side.",
      );
    const over = takes === "over" || takes === "burns";
    mark(over ? `${milliamps()} · limit ${LED.rated} mA` : milliamps(), over);
    const amps = Number((current / 1000).toPrecision(3));
    const sum = `The LED takes ${LED.volts} V of the ${SUPPLY} V. The other ${SUPPLY - LED.volts} V\u00a0÷\u00a0${ohms(CHOICES[seated])} = ${amps} A, which is ${milliamps()}.`;
    if (takes === "faint")
      s.say(
        "plain",
        "You can hardly see it",
        `${sum} Safe, but too little to light it properly.`,
      );
    if (takes === "over")
      s.say(
        "bad",
        "Bright, but over its limit",
        `${sum} It runs hot and wears out early.`,
      );
    if (takes === "dim" || takes === "bright") {
      lit = true;
      s.solved();
      s.say(
        "ok",
        takes === "dim" ? "That works, a little dimmer" : "That's the one",
        `${sum} ${takes === "dim" ? "Safe, and easier on a battery." : "Bright, and inside the limit."}`,
      );
    }
  };

  for (const [i, { value, group, rest }] of set.entries())
    s.labels.item({
      id: `r${i}`,
      text: ohms(value),
      at: () =>
        seated === i
          ? new THREE.Vector3(GAP[0], 1.3, GAP[1])
          : // On the tape the label points at the near leg, clear of the bands.
            group.position
              .clone()
              .add(new THREE.Vector3(0, 0, group.rotation.y ? 1.2 : 0)),
      // In the board it stands clear of the resistor. In a tall window the
      // tape runs up the screen, so the labels go beside it.
      off: () => (seated === i ? [-10, 58] : s.tall() ? [38, 0] : [0, 34]),
      body: () => (seated === i ? fitted : group),
      where: () => (seated === i ? "in the board" : "on the tape"),
      inside: () => (seated === i ? "gap" : null),
      high: 2.2,
      card: resistorCard(value, () => s.topic("resistor")),
      carry: (to) => {
        unplug();
        if (seated === i) out();
        group.rotation.y = 0;
        group.position.copy(to);
      },
      drop: (place) => {
        unplug();
        if (place) seat(i);
        else {
          if (seated === i) out();
          rest();
        }
        guide();
      },
    });
  s.labels.place({
    id: "gap",
    text: "Put it here",
    at: atGap,
    off: [-30, -76],
    full: () => seated >= 0,
  });
  const usb = () =>
    s.labels.control({
      id: "usb",
      text: () => (on ? "Unplug" : "Plug in"),
      name: () => (on ? "Unplug the USB cable" : "Plug in the USB cable"),
      at: () => new THREE.Vector3(PLUG.x, 1.8, PLUG.z + gap),
      off: [-10, -52],
      body: () => brain.cable,
      ready: () => !on && seated >= 0,
      press: () => (on ? unplug() : plugIn()),
      pull: {
        high: 1.46,
        carry(to) {
          const cm = Math.max(0, Math.min(PULLED, to.z - PLUG.z));
          if (on && cm > 0.3) unplug(cm);
          if (!on) slide(cm);
        },
        drop() {
          if (gap < PULLED * 0.6) plugIn();
          else slide(PULLED);
        },
      },
    });
  /** Taken away with a dead LED, when the plug makes no difference. */
  let unusb = usb();
  s.labels.tag({
    id: "led",
    text: "LED",
    at: atBulb,
    off: [64, -34],
    body: () => bulb.group,
    card: () => ({
      ...about.led,
      act: lit && !dead ? { text: "Turn it round", run: flip } : undefined,
    }),
  });
  s.labels.tag({
    id: "brain",
    text: about.controller.title,
    at: () => new THREE.Vector3(BRAIN.x, 1.5, BRAIN.z - 1.4),
    off: [-20, -64],
    body: () => brain.group,
    card: () => about.controller,
  });
  s.labels.tag({
    id: "board",
    text: about.breadboard.title,
    at: () => new THREE.Vector3(1.9, 0.9, s.tall() ? -1.2 : 1.3),
    off: () => (s.tall() ? [30, -50] : [74, 14]),
    body: () => board,
    card: () => about.breadboard,
  });
  s.labels.arrow(
    // From between two of them, so it doesn't point one out.
    () => new THREE.Vector3(TAPE.x - 0.63, 0.2, TAPE.z - 0.3),
    atGap,
  );
  s.look(
    {
      at: [-2.6, 0.6, 1.75],
      from: [0.04, 1, 0.9],
      w: 16.4,
      h: 9.8,
      tall: { at: [-2.4, 0.6, 1.7], from: [-1, 1.35, 0.1], w: 11.4, h: 13 },
    },
    { cut: true },
  );

  const burn = () => {
    dead = true;
    culprit = seated;
    unusb();
    s.sound.play("burn");
    bulb.burn();
    s.expose(1);
    if (!s.calm) {
      puff = createSmoke([BULB[0], 3, BULB[1]], 0.55);
      s.world.add(puff.group);
    }
    s.say(
      "bad",
      "The LED burned out",
      `With only ${ohms(CHOICES[seated])} in the way, ${milliamps()} rushed through it: ${Math.round(current / LED.rated)} times its limit.`,
    );
    const done = s.labels.control({
      id: "fresh",
      text: () => "Fit a new LED",
      at: atBulb,
      off: [70, 34],
      ready: () => true,
      press() {
        done();
        replace();
      },
    });
    guide();
  };
  /** The dead one stays in the lab, as a reminder. */
  const replace = () => {
    if (puff) s.free(puff.group);
    puff = null;
    if (ash) s.free(ash);
    // One lamp in the scene at a time: a second would rebuild every shader.
    bulb.light.visible = false;
    ash = bulb.group;
    ash.position.set(-4.1, 0.29, 1.5);
    ash.rotation.set(0, 0.7, Math.PI / 2);
    bulb = createLed();
    right = true;
    dead = false;
    legs();
    plant();
    if (seated === culprit) out();
    unusb = usb();
    unplug();
  };
  guide();
  s.run((dt) => {
    if (dead) return puff?.tick(dt) ?? false;
    if (ledTakes(current) !== "burns") return false;
    hot += dt;
    if (hot > 0.9) burn();
    return true;
  });
};
