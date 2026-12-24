import { type Run, wheelSpeeds } from "@/lib/lab/run";
import type { Shell } from "../bench";
import type { View } from "../camera";
import type { V3 } from "../geo";
import { AXLE_X, type createRobot } from "../robot";
import { bounds, centreline, middle } from "../track";

export type Robot = ReturnType<typeof createRobot>;

export const line = centreline();
const [MX, MZ] = middle(line);
/** The paper's height above the bench. */
export const PAPER = 0.5;
/** Where on the line the robot starts, metres from the line's own start. */
export const START = 0.3;

/** What the robot leaves behind it: dark enough for white paper. */
export const ORANGE = 0xb45309;

/** Seconds a part takes to go in. */
export const SEAT = 0.12;

/** The whole track, with room for the robot's wheels outside the line. */
const [XS, ZS] = bounds(line).map(([a, b]) => [a - 9, b + 9]);
export const OVERHEAD: View = {
  at: [MX, 0, MZ + 3],
  from: [0.04, 1, 0.42],
  fit: XS.flatMap((x) => ZS.map((z): V3 => [x, PAPER, z])),
  // The long side of the track up the screen.
  tall: { at: [MX + 2, 0, MZ], from: [0.24, 1, 0.02] },
};

export function pose(bot: Robot, { state }: Run, y = PAPER) {
  // The physics follows the middle of the axle; the model's origin is ahead of it.
  const [x, z, turn] = [state.x * 100, -state.y * 100, state.th];
  bot.root.position.set(
    x - Math.cos(turn) * AXLE_X,
    y,
    z + Math.sin(turn) * AXLE_X,
  );
  bot.root.rotation.y = turn;
}
/** Turns the wheels, and sounds the motors that turn them. */
export function roll(s: Shell, bot: Robot, r: Run, dt: number) {
  const turning = wheelSpeeds(r).map((v) => v / r.params.wheelR);
  for (const [i, w] of turning.entries()) bot.wheels[i].rotation.z -= w * dt;
  s.sound.motors(...turning);
}
/** The sensors' own lamps show what each one sees. Dark without a run: it is off. */
export function lamps(bot: Robot, r?: Run) {
  for (const [i, lamp] of bot.sensorLamps.entries())
    lamp.emissiveIntensity = (r?.read[i] ?? 0) * 4;
}
export const moving = ({ state }: Run) =>
  Math.abs(state.v) + Math.abs(state.w) > 0.001;
