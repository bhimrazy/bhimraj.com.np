import { describe, expect, test } from "vitest";
import {
  forward,
  LED,
  LED_CIRCUIT,
  ledCurrent,
  ledTakes,
  motor,
  MOTOR_BASE,
  nets,
  plug,
  powered,
  ROBOT,
  supplied,
  type Wire,
} from "@/lib/lab/circuit";

const w = (from: string, to: string): Wire => ({ from, to, hex: 0 });
const without = (list: Wire[], ...ends: string[]) =>
  list.filter((x) => !ends.includes(x.from));
const GROUND = w("drv.GND", "nano.GND2");

describe("one motor on the bench", () => {
  const with2 = (a: string, b: string, ...more: Wire[]) =>
    motor([...MOTOR_BASE, ...more, w("m.a", a), w("m.b", b)], "m");
  test("a loose wire does nothing", () => {
    expect(motor([...MOTOR_BASE, GROUND, w("m.a", "drv.OUT3")], "m")).toEqual({
      is: "open",
    });
  });
  test("both leads in the same place do nothing", () => {
    expect(with2("drv.OUT3", "drv.OUT3", GROUND)).toEqual({
      is: "nothing",
      why: "same-point",
    });
  });
  test("between a controller pin and ground, the pin is overloaded", () => {
    expect(with2("nano.D9", "nano.GND")).toEqual({ is: "overload" });
    expect(with2("nano.GND", "nano.D9")).toEqual({ is: "overload" });
  });
  test("the driver's low output is ground too, so a pin is overloaded through it", () => {
    expect(with2("nano.D10", "drv.OUT4", GROUND)).toEqual({ is: "overload" });
  });
  test("the driver's high output against controller ground is a live circuit: it turns", () => {
    expect(with2("drv.OUT3", "nano.GND", GROUND)).toMatchObject({
      is: "turns",
      way: 1,
    });
    expect(with2("nano.GND", "drv.OUT3", GROUND)).toMatchObject({
      is: "turns",
      way: -1,
    });
  });
  test("the driver's high output against a pin pushes battery voltage into the pin", () => {
    expect(with2("drv.OUT3", "nano.D10", GROUND)).toEqual({ is: "backfeed" });
  });
  test("two grounds make no voltage", () => {
    expect(with2("drv.OUT4", "nano.GND", GROUND)).toEqual({
      is: "nothing",
      why: "same-level",
    });
  });
  test("every place both leads can go has an answer, with and without the shared ground", () => {
    const spots = ["nano.D10", "nano.GND", "drv.OUT3", "drv.OUT4"];
    for (const a of spots)
      for (const b of spots)
        for (const more of [[], [GROUND]])
          expect(with2(a, b, ...more).is).not.toBe("open");
  });
  test("on the driver but without a shared ground, it can't be relied on", () => {
    expect(with2("drv.OUT3", "drv.OUT4")).toEqual({ is: "unsteady" });
  });
  test("with the shared ground it turns, and swapping the leads turns it the other way", () => {
    expect(with2("drv.OUT3", "drv.OUT4", GROUND)).toMatchObject({
      is: "turns",
      way: 1,
    });
    expect(with2("drv.OUT4", "drv.OUT3", GROUND)).toMatchObject({
      is: "turns",
      way: -1,
    });
  });
  test("the driver side nobody signals stays off", () => {
    expect(with2("drv.OUT1", "drv.OUT2", GROUND)).toEqual({
      is: "nothing",
      why: "no-signal",
    });
  });
  test("no battery, no movement", () => {
    expect(
      motor(
        [
          ...without(MOTOR_BASE, "bat.+"),
          GROUND,
          w("m.a", "drv.OUT3"),
          w("m.b", "drv.OUT4"),
        ],
        "m",
      ),
    ).toEqual({ is: "nothing", why: "no-supply" });
  });
});

describe("moving a lead", () => {
  const at = { red: "drv.OUT3", black: "drv.OUT4" };
  test("into an output that is taken: the two trade places", () => {
    expect(plug(at, "red", "drv.OUT4")).toEqual({
      red: "drv.OUT4",
      black: "drv.OUT3",
    });
  });
  test("from the bench into an output that is taken: the other comes loose", () => {
    expect(plug({ ...at, red: "" }, "red", "drv.OUT4")).toEqual({
      red: "drv.OUT4",
      black: "",
    });
  });
  test("two leads can share a ground", () => {
    expect(plug({ ...at, black: "nano.GND" }, "red", "nano.GND")).toEqual({
      red: "nano.GND",
      black: "nano.GND",
    });
  });
});

describe("the finished robot", () => {
  test("the battery feeds the driver, and the driver's 5 V wakes the controller", () => {
    expect(supplied(ROBOT)).toBe(true);
    expect(powered(ROBOT, false)).toBe(true);
    expect(powered(without(ROBOT, "drv.GND"), false)).toBe(false);
  });
  test("both wheels roll forward", () => {
    expect([forward(ROBOT, "left"), forward(ROBOT, "right")]).toEqual([1, 1]);
  });
  test("wired the same way as the right motor, the left wheel rolls back", () => {
    const same = [
      ...without(ROBOT, "left.a", "left.b"),
      w("left.a", "drv.OUT1"),
      w("left.b", "drv.OUT2"),
    ];
    expect([forward(same, "left"), forward(same, "right")]).toEqual([-1, 1]);
  });
  test("every sensor has power, ground and an analog input of its own", () => {
    const n = nets(ROBOT);
    expect(n.same("sens.VCC", "nano.5V")).toBe(true);
    expect(n.same("sens.GND", "nano.GND")).toBe(true);
    for (let i = 1; i <= 5; i++)
      expect(n.same(`sens.S${i}`, `nano.A${i - 1}`)).toBe(true);
  });
  test("no wire shorts the supply", () => {
    for (const list of [ROBOT, MOTOR_BASE, LED_CIRCUIT]) {
      const n = nets(list);
      for (const plus of ["bat.+", "sw.out", "nano.5V", "drv.+5V", "drv.+12V"])
        for (const minus of ["bat.-", "nano.GND", "drv.GND"])
          expect(n.same(plus, minus)).toBe(false);
      expect(n.same("bat.+", "nano.5V")).toBe(false);
    }
  });
});

describe("the LED", () => {
  test("220 ohm on 5 V gives 13.6 mA, inside the rating", () => {
    expect(ledCurrent(220)).toBeCloseTo(13.6, 1);
    expect(ledCurrent(220)).toBeLessThan(LED.rated);
  });
  test.each([
    [10, "burns"],
    [47, "over"],
    [220, "bright"],
    [1000, "dim"],
    [10000, "faint"],
  ])("%i ohm on 5 V: %s", (ohms, takes) => {
    expect(ledTakes(ledCurrent(ohms))).toBe(takes);
  });
  test("put in backwards it passes nothing, so even 10 ohm can't burn it", () => {
    expect(ledCurrent(10, 5, false)).toBe(0);
  });
  test("on the 7.4 V pack the same resistor would be over it", () => {
    expect(ledCurrent(220, 7.4)).toBeGreaterThan(LED.rated);
  });
});
