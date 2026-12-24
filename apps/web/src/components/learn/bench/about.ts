import { bands, ohms } from "@/lib/lab/resistor";
import type { Card } from "./card";

/** What each part is, for its card. Figures: the building-lab-lessons skill's facts.md. */
export const about = {
  battery: {
    title: "Battery",
    does: "Two lithium cells in series: 7.4 V. They power the robot.",
    detail:
      "With real parts: never let its two leads touch. Six AA cells (7.2 V) are the safer choice.",
  },
  driver: {
    title: "Motor driver",
    does: "A small board that passes the battery's current to the motors when the microcontroller tells it to.",
    detail: "This one, an L298, loses about 2 V on the way.",
  },
  controller: {
    title: "Microcontroller",
    does: "A small computer. It reads the sensors and tells the motor driver what to do.",
    detail:
      "Each pin gives 5 V, and 40 mA at the very most. An Arduino Nano is one.",
  },
  sensors: {
    title: "IR sensors",
    does: "Five pairs of infrared lamp and detector. White paper sends the light back, black tape doesn't.",
    detail: "They work best about 2.5 mm above the paper.",
  },
  motor: {
    title: "Gear motor",
    does: "A small fast motor behind a 1:48 gearbox, so it turns slowly and pushes hard.",
    detail: "At 6 V it takes about 160 mA running free, and 1.5 A held still.",
  },
  caster: {
    title: "Ball caster",
    does: "Rolls any way it's pushed, so the two wheels do all the steering.",
  },
  led: {
    title: "Red LED",
    does: "Lights when current flows through it, one way only.",
    detail: "Long leg to the + side. It takes about 2 V, and 20 mA at most.",
  },
  breadboard: {
    title: "Breadboard",
    does: "Holds parts and joins them without solder.",
    detail: "Each short row of five holes is joined inside.",
  },
  lead: {
    title: "Motor lead",
    does: "One of the motor's two wires. Current goes in through one and comes back through the other.",
  },
  ground: {
    title: "Ground wire",
    does: "Ground is the 0 V side, the way back to the battery. Both boards have one.",
    detail: "Joined, they agree on what 0 V is, so a signal can be read.",
  },
} satisfies Record<string, Card>;

export function resistorCard(value: number, more: () => void): Card {
  return {
    title: `${ohms(value)} resistor`,
    does: "Holds current back. More ohms, less current.",
    stripes: bands(value),
    more: { text: "How to read the stripes", run: more },
  };
}
