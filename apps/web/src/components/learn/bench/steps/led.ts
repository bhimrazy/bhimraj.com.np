import * as THREE from "three";
import { LED, LED_CIRCUIT, ledCurrent, ledTakes } from "@/lib/lab/circuit";
import { inOhms } from "@/lib/lab/resistor";
import { about, inNumbers, resistorCard } from "../about";
import type { StepScene } from "../bench";
import { box, mesh, weld } from "../geo";
import { createLoom, type Port } from "../loom";
import { M } from "../materials";
import {
  brain as createBrain,
  breadboard,
  breadboardHole,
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
/** The strip of resistors, and how far apart they are: room for a label each. */
const TAPE = { x: -0.2, z: 4.5, step: 1.9 };
/** The controller stands end on, so its USB plug is beside the resistors. */
const BRAIN = { x: -6.7, z: -0.6 };
/** How far the USB plug is pulled out, cm. */
const PULLED = 1.3;
/** Seconds at far too much current before the LED burns, and then until a new one is offered. */
const [BURNS, MOURN] = [0.9, 1.2];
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
      mesh(box(9.4, 0.05, 0.6, 0), M.plastic(0xe9e2d2, 0.8), [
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
  /** They have plugged it in, so it goes back in by itself after each change. */
  let live = false;
  let flips = 0;
  let current = 0;
  let hot = 0;
  let dead = false;
  /** The new LED is on offer. */
  let offered = false;
  /** It has lit properly, so turning it round can come up. */
  let lit = false;
  let backwards = false;
  let puff: ReturnType<typeof createSmoke> | null = null;
  let ash: THREE.Object3D | null = null;
  /** The resistor that burned the LED. */
  let culprit = -1;
  /** What to do while the place is empty: the last try says which way to go. */
  let hint = "Move a resistor to the ring.";

  const plant = () => {
    // Ends a turn still under way.
    flips++;
    bulb.group.position.set(BULB[0], SEATED, BULB[1]);
    bulb.group.rotation.y = right ? Math.PI : 0;
    s.world.add(bulb.group);
  };
  /** Lifts it out, so its long leg shows, turns it and puts it back. */
  const flip = () => {
    if (dead) return;
    unplug();
    s.acts();
    right = !right;
    const mine = ++flips;
    s.now("Watch the LED.");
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
      if (k < 1) return;
      s.sound.play("seat");
      if (live) return plugIn();
      if (lit) offerFlip();
      guide();
    });
    legs();
  };
  const offerFlip = () =>
    s.acts({
      text: right ? "Turn the LED round" : "Turn it back round",
      run: flip,
    });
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
  const mark = (
    text: string,
    bad = false,
    at = atBulb,
    // Beside it: over it, a low window would push this down onto the light.
    off: [number, number] = [92, 4],
  ) => {
    unmark?.();
    unmark = s.labels.note({
      id: "result",
      text,
      at,
      off,
      bad: () => bad,
    });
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
          at: () => new THREE.Vector3(BULB[0] + 0.127, 1.5, BULB[1]),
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
      group.position.set(TAPE.x + (i - 2) * TAPE.step, 0.22, TAPE.z);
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
    s.ease(SEAT, (k) => {
      fitted.position.setY(0.6 * (1 - k * k));
      if (k === 1 && live && seated === i) plugIn();
    });
  };

  const RESISTORS = CHOICES.map((_, i) => `r${i}`);
  const guide = () => {
    // Nothing to do until a new one is offered.
    if (dead)
      return s.now(offered ? "Fit a new LED." : "The LED burned out.", "fresh");
    if (seated < 0) return s.now(hint, ...RESISTORS);
    if (!on) return s.now("Plug in the USB cable.", "usb");
    const takes = ledTakes(current);
    if (takes === "dark") return s.now("Turn the LED back round.");
    hint = "Move a resistor to the ring.";
    if (takes === "faint") hint = "Try a smaller resistor.";
    if (takes === "over" || takes === "burns") hint = "Try a bigger resistor.";
    if (takes === "faint" || takes === "over") return s.now(hint, ...RESISTORS);
    if (takes === "dim")
      return s.now("Press Next, or try a brighter one.", ...RESISTORS);
    if (takes === "burns") return s.now("Watch the LED.");
    if (takes === "bright")
      s.now(
        backwards
          ? "Press Next, or try another resistor."
          : "Press Next, or turn the LED round.",
      );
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
    if (on) return;
    on = live = true;
    // An LED still being turned goes in first.
    plant();
    const from = gap;
    s.ease(0.15, (k) => {
      if (!on) return;
      slide(from * (1 - k));
      if (k === 1) powered();
    });
  };
  /** Also happens by itself as soon as a part is touched. */
  const unplug = (cm = PULLED) => {
    if (!on) return;
    on = false;
    // What killed it stays written on it.
    if (!dead) {
      unmark?.();
      unmark = null;
    }
    s.sound.play("unplug");
    s.past();
    slide(cm);
    current = 0;
    // A burned one stays black.
    if (!dead) shine(0);
    guide();
  };
  const powered = () => {
    s.sound.play("plug");
    hot = 0;
    current =
      dead || seated < 0 ? 0 : ledCurrent(CHOICES[seated], SUPPLY, right);
    s.ease(SEAT, (k) => on && !dead && shine(current * k));
    tell();
    guide();
  };
  const milliamps = () =>
    `${current < LED.rated ? Number(current.toFixed(1)) : Math.round(current)} mA`;
  const tell = () => {
    s.acts();
    if (dead)
      return s.say(
        "bad",
        "Nothing lights",
        "This LED has burned out, so no current can flow through it.",
      );
    if (seated < 0) {
      mark("Gap", true, atGap, [-46, 44]);
      return s.say(
        "bad",
        "Nothing lights",
        "There's a gap in the circuit, so no current can flow round it.",
      );
    }
    const takes = ledTakes(current);
    if (takes === "dark") {
      backwards = true;
      s.acts({ text: "Turn it back round", run: flip, main: true });
      return s.say(
        "plain",
        "Backwards, it stays dark",
        "Current goes through an LED one way only. Its long leg has to be on the + side, where the red wire is.",
      );
    }
    const over = takes === "over" || takes === "burns";
    mark(over ? `${milliamps()} · limit ${LED.rated} mA` : milliamps(), over);
    const value = inOhms(CHOICES[seated]);
    const left = SUPPLY - LED.volts;
    const sum = `The LED takes ${LED.volts} V of USB's ${SUPPLY} V. The other ${left} V\u00a0÷\u00a0${value} = ${milliamps()}.`;
    if (takes === "faint")
      s.say(
        "plain",
        `${value}: you can hardly see it`,
        `${sum} Safe, but too little to light it properly.`,
      );
    if (takes === "over")
      s.say(
        "bad",
        `${value}: bright, but over its limit`,
        `${sum} It's made for ${LED.rated} mA, so it runs hot and wears out early.`,
      );
    if (takes === "dim" || takes === "bright") {
      lit = true;
      s.solved();
      s.say(
        "ok",
        takes === "dim"
          ? `${value}: safe, a little dimmer`
          : `${value}: bright and safe`,
        `${sum} The smallest safe resistor is ${left} V\u00a0÷\u00a0${LED.rated} mA = ${(left / LED.rated) * 1000} Ω.`,
      );
    }
    if (lit && !over) offerFlip();
  };

  for (const [i, { value, group, rest }] of set.entries())
    s.labels.item({
      id: `r${i}`,
      text: inOhms(value),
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
    // The task speaks of it before anything is picked up.
    open: () => seated < 0 && !dead,
  });
  /** Whether it was in when they took hold of it. */
  let was: boolean | null = null;
  s.labels.control({
    id: "usb",
    text: () => (on ? "Unplug" : "Plug in"),
    name: () => (on ? "Unplug the USB cable" : "Plug in the USB cable"),
    at: () => new THREE.Vector3(PLUG.x, 1.8, PLUG.z + gap),
    off: [-10, -52],
    body: () => brain.cable,
    ready: () => !on && !dead && seated >= 0,
    press() {
      if (!on) return plugIn();
      live = false;
      unplug();
    },
    pull: {
      high: 1.46,
      carry(to) {
        was ??= on;
        const cm = Math.max(0, Math.min(PULLED, to.z - PLUG.z));
        if (on && cm > 0.3) unplug(cm);
        if (!on) slide(cm);
      },
      drop() {
        was = null;
        if (gap < PULLED * 0.6) return plugIn();
        live = false;
        slide(PULLED);
      },
      cancel() {
        if (was) plugIn();
        else slide(PULLED);
        was = null;
      },
    },
  });
  s.labels.tag({
    id: "led",
    text: "LED",
    at: atBulb,
    off: [64, -34],
    body: () => bulb.group,
    card: () => about.led,
  });
  s.labels.tag({
    id: "brain",
    text: about.controller.title,
    tone: "quiet",
    at: () => new THREE.Vector3(BRAIN.x, 1.5, BRAIN.z - 1.4),
    off: [-20, -64],
    body: () => brain.group,
    card: () => inNumbers.controller,
  });
  s.labels.tag({
    id: "board",
    text: about.breadboard.title,
    tone: "quiet",
    at: () => new THREE.Vector3(1.9, 0.9, s.tall() ? -1.2 : 1.3),
    off: () => (s.tall() ? [30, -50] : [74, 14]),
    body: () => board,
    card: () => about.breadboard,
  });
  s.labels.arrow(
    // From between two of them, so it doesn't point one out.
    () => new THREE.Vector3(TAPE.x - 1.5 * TAPE.step, 0.2, TAPE.z - 0.3),
    atGap,
  );
  s.look(
    {
      at: [-2.4, 0.6, 1.95],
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
    s.sound.play("burn");
    bulb.burn();
    s.expose(1);
    if (!s.calm) {
      puff = createSmoke([BULB[0], 3, BULB[1]], 0.55);
      s.world.add(puff.group);
    }
    const value = inOhms(CHOICES[seated]);
    mark(`Burned: up to ${milliamps()}`, true);
    s.acts();
    s.say(
      "bad",
      `${value}: the LED burned out`,
      `The LED takes about ${LED.volts} V of USB's ${SUPPLY} V. The other ${SUPPLY - LED.volts} V\u00a0÷\u00a0${value} is up to ${milliamps()}, and it's made for ${LED.rated} mA.`,
    );
    guide();
  };
  /** Not at once: first they see what happened. */
  const offerNew = () => {
    offered = true;
    const done = s.labels.control({
      id: "fresh",
      text: () => "Fit a new LED",
      at: atBulb,
      off: [84, 44],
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
    unplug();
    unmark?.();
    unmark = null;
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
    dead = offered = false;
    s.past();
    legs();
    plant();
    if (seated === culprit) out();
    guide();
    s.wake();
  };
  guide();
  s.run((dt) => {
    hot += dt;
    if (dead) {
      if (!offered && hot > BURNS + MOURN) offerNew();
      return (puff?.tick(dt) ?? false) || !offered;
    }
    if (ledTakes(current) !== "burns") return false;
    if (hot > BURNS) burn();
    return true;
  });
};
