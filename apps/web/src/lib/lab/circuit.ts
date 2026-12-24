/**
 * What is joined to what, and what a motor or LED does because of it. The
 * scene draws its wires from the same lists, so a picture can't disagree with
 * its result. Pure.
 */
/** Two named pins, "part.pin", and the wire's colour. */
export type Wire = { from: string; to: string; hex: number };

/** Joins inside the parts: the controller's two grounds, and the battery switch, taken as on. */
const INSIDE: [string, string][] = [
  ["nano.GND", "nano.GND2"],
  ["sw.in", "sw.out"],
];

export function nets(wires: Pick<Wire, "from" | "to">[]) {
  const up = new Map<string, string>();
  const find = (id: string): string => {
    const p = up.get(id) ?? id;
    return p === id ? id : find(p);
  };
  const join = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) up.set(x, y);
  };
  for (const [a, b] of INSIDE) join(a, b);
  for (const w of wires) join(w.from, w.to);
  return { same: (a: string, b: string) => find(a) === find(b) };
}

export type Verdict =
  | { is: "open" } // an end hangs loose
  | {
      is: "nothing";
      why: "same-point" | "same-level" | "no-supply" | "no-signal";
    }
  | { is: "unsteady" } // no shared ground, so nobody can say what the driver makes of the signal
  | { is: "overload" } // the motor's current would have to come from a controller pin
  | { is: "backfeed" } // battery voltage pushed into a controller pin
  | { is: "turns"; way: 1 | -1 };

const PINS = ["D5", "D6", "D9", "D10"].map((p) => `nano.${p}`);

/** Is the board awake? By USB, or by 5 V and ground from the driver's regulator. */
export function powered(wires: Wire[], usb: boolean) {
  const n = nets(wires);
  return (
    usb ||
    (supplied(wires) &&
      n.same("drv.+5V", "nano.5V") &&
      n.same("drv.GND", "nano.GND"))
  );
}
export function supplied(wires: Wire[]) {
  const n = nets(wires);
  return n.same("bat.+", "drv.+12V") && n.same("bat.-", "drv.GND");
}

type Level = {
  from: "battery" | "pin" | "ground";
  side: "driver" | "controller";
  signalled: boolean;
};
/** What holds a point at its voltage. The program drives the first input of each pair high and the second low. */
function level(n: ReturnType<typeof nets>, t: string): Level | null {
  for (const [out, input, high] of [
    ["OUT1", "IN1", true],
    ["OUT2", "IN2", false],
    ["OUT3", "IN3", true],
    ["OUT4", "IN4", false],
  ] as const)
    if (n.same(t, `drv.${out}`))
      return {
        from: high ? "battery" : "ground",
        side: "driver",
        signalled: PINS.some((p) => n.same(`drv.${input}`, p)),
      };
  if (n.same(t, "nano.GND"))
    return { from: "ground", side: "controller", signalled: true };
  if (PINS.some((p) => n.same(t, p)))
    return { from: "pin", side: "controller", signalled: true };
  return null;
}

/**
 * What the motor does, from the voltage at each of its two ends. Every place a
 * lead can go has a level, so no live circuit is mistaken for a dead one.
 */
export function motor(wires: Wire[], id: string, usb = true): Verdict {
  const n = nets(wires);
  const [a, b] = [level(n, `${id}.a`), level(n, `${id}.b`)];
  if (!a || !b) return { is: "open" };
  if (n.same(`${id}.a`, `${id}.b`)) return { is: "nothing", why: "same-point" };
  if (a.side === "driver" || b.side === "driver") {
    if (!supplied(wires) || !powered(wires, usb))
      return { is: "nothing", why: "no-supply" };
    if (!a.signalled || !b.signalled)
      return { is: "nothing", why: "no-signal" };
    if (!n.same("drv.GND", "nano.GND")) return { is: "unsteady" };
  }
  const kinds = [a.from, b.from];
  if (a.from === b.from) return { is: "nothing", why: "same-level" };
  if (kinds.includes("pin"))
    return { is: kinds.includes("battery") ? "backfeed" : "overload" };
  return { is: "turns", way: a.from === "battery" ? 1 : -1 };
}

/**
 * Puts a lead in a hole; `at` says where each lead is now. Two wires can share
 * a ground, but an output holds one: the lead that was there takes the other's
 * old place.
 */
export function plug(
  at: Record<string, string>,
  lead: string,
  hole: string,
): Record<string, string> {
  const other = Object.keys(at).find((l) => l !== lead && at[l] === hole);
  const moved = { ...at, [lead]: hole };
  if (other && hole !== "nano.GND") moved[other] = at[lead];
  return moved;
}

/** Red 5 mm LED (2.0 V typical, 20 mA rated) and its resistor on the controller's 5 V pin. */
export const LED = { volts: 2, rated: 20 };
/** `forward`: the long leg faces the supply. The other way round an LED passes nothing. */
export const ledCurrent = (ohms: number, supply = 5, forward = true) =>
  forward ? ((supply - LED.volts) / ohms) * 1000 : 0;

/** How the LED takes a current in mA. */
export function ledTakes(mA: number) {
  if (mA === 0) return "dark";
  if (mA < 1) return "faint";
  if (mA < 8) return "dim";
  if (mA <= LED.rated) return "bright";
  return mA <= 100 ? "over" : "burns";
}

export const RED = 0xc4201c;
export const BLACK = 0x1a1a1c;
const wire = (from: string, to: string, hex: number): Wire => ({
  from,
  to,
  hex,
});

export const LED_CIRCUIT: Wire[] = [
  wire("nano.5V", "bb.r", RED),
  wire("nano.GND", "bb.k", BLACK),
];

/** Battery, driver and signal, with the motor's two leads and the shared ground left for the learner. */
export const MOTOR_BASE: Wire[] = [
  wire("bat.+", "sw.in", RED),
  wire("sw.out", "drv.+12V", RED),
  wire("bat.-", "drv.GND", BLACK),
  wire("nano.D6", "drv.IN3", 0xe8681a),
  wire("nano.D5", "drv.IN4", 0xf0c419),
];

/** The finished robot. The left motor faces the other way, so its leads are swapped. */
export const ROBOT: Wire[] = [
  wire("bat.+", "sw.in", RED),
  wire("sw.out", "drv.+12V", RED),
  wire("bat.-", "drv.GND", BLACK),
  wire("drv.+5V", "nano.5V", RED),
  wire("drv.GND", "nano.GND2", BLACK),
  wire("nano.D10", "drv.IN1", 0xe8681a),
  wire("nano.D9", "drv.IN2", 0xf0c419),
  wire("nano.D6", "drv.IN3", 0x1f8a43),
  wire("nano.D5", "drv.IN4", 0x1f55b5),
  wire("left.a", "drv.OUT2", RED),
  wire("left.b", "drv.OUT1", BLACK),
  wire("right.a", "drv.OUT3", RED),
  wire("right.b", "drv.OUT4", BLACK),
  wire("sens.VCC", "nano.5V", RED),
  wire("sens.GND", "nano.GND", BLACK),
  ...["A0", "A1", "A2", "A3", "A4"].map((a, i) =>
    wire(
      `sens.S${i + 1}`,
      `nano.${a}`,
      [0xf2f1ec, 0x7a3fa0, 0x86878a, 0x1f8a43, 0x2f7fb8][i],
    ),
  ),
];

/** +1 when a wheel rolls the robot forward. The left motor is mounted turned round. */
export const forward = (wires: Wire[], side: "left" | "right"): 1 | 0 | -1 => {
  const v = motor(wires, side, false);
  return v.is === "turns"
    ? ((v.way * (side === "left" ? -1 : 1)) as 1 | -1)
    : 0;
};
