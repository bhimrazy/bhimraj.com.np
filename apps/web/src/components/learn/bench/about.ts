import { bands, inOhms, ohms } from "@/lib/lab/resistor";
import type { Card } from "./card";

/** What each part is, for its card. Figures: the building-lab-lessons skill's facts.md. */
export const about = {
  battery: {
    title: "Battery",
    does: "Two lithium cells, 7.4 V together. They power the robot.",
    detail:
      "If its two wires touch, it can start a fire. Six rechargeable AA cells (7.2 V) are safer.",
  },
  driver: {
    title: "Motor driver",
    does: "A switch for big currents. It passes the battery's current to the motors when the microcontroller tells it to.",
  },
  controller: {
    title: "Microcontroller",
    does: "The robot's brain: a small computer. It reads the sensors and tells the motor driver what to do.",
    detail: "This one is an Arduino Nano.",
  },
  sensors: {
    title: "IR sensors",
    does: "Five small lamps, each with a detector beside it, looking down. White paper sends the light back. Black tape sends back very little.",
    detail:
      "The light is infrared (IR), which you can't see. They work best about 3 mm above the paper.",
  },
  motor: {
    title: "Gear motor",
    does: "A small, fast motor with gears in front, so the wheel turns slowly and pushes hard.",
  },
  caster: {
    title: "Ball caster",
    does: "A ball that rolls any way it's pushed, so the two wheels do all the steering.",
  },
  led: {
    title: "Red LED",
    does: "A small lamp. It lights when current flows through it, one way only: the long leg goes to the + side.",
    detail: "Each of the robot's IR sensors has an LED inside too.",
  },
  breadboard: {
    title: "Breadboard",
    does: "Holds parts and joins them without solder.",
    detail: "Each short row of five holes is joined inside.",
  },
  wire: {
    title: "Motor wires",
    does: "Current goes in through one wire and comes back through the other.",
  },
  ground: {
    title: "Ground wire",
    does: "Ground is the 0 V side, the way back to the battery. This wire joins the ground of the two boards.",
  },
} satisfies Record<string, Card>;

/** With its figures, for the lessons that turn on them. */
export const inNumbers = {
  controller: {
    ...about.controller,
    detail:
      "A signal pin gives 5 V. Keep it under 20 mA; over 40 mA can damage it. The 5V pin is separate: it passes on USB power.",
  },
  motor: {
    ...about.motor,
    detail:
      "It needs up to 1,500 mA (1.5 A) to start turning, and about 160 mA once it runs freely.",
  },
} satisfies Record<string, Card>;

export function resistorCard(value: number, more: () => void): Card {
  return {
    title: `${inOhms(value)} resistor`,
    does: "Holds back the current in the whole loop. More ohms, less current.",
    detail: value >= 1000 ? `Also written ${ohms(value)}.` : undefined,
    stripes: bands(value),
    more: { text: "How to read the stripes", run: more },
  };
}
