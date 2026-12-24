import {
  type Control,
  control,
  loopTrack,
  nearest,
  pointOn,
  readSensors,
  ROBOT,
  robotAt,
  type RobotParams,
  type RobotState,
  step,
  type Track,
} from "./robot";

/** One drive: the robot, its program and how well it has kept to the line. */
export type Run = {
  params: RobotParams;
  control: Control;
  track: Track;
  state: RobotState;
  side: number;
  duty: [number, number];
  /** Darkness under each sensor, 0..1. */
  read: number[];
  /** Time handed over but not yet simulated. */
  owed: number;
  ticks: number;
  at: number;
  /** Metres driven along the line. */
  distance: number;
  /** Metres from the line, now and at worst. */
  off: number;
  worst: number;
};

/** What the finished robot runs: 65% power, steering in proportion. */
export const STEER = {
  kind: "steer",
  base: 0.65,
  gain: 20,
} satisfies Control;
export const track = loopTrack();

const DT = 0.001;
/** Physics steps between two looks at the sensors: 100 looks a second. */
const EVERY = 10;

export function begin(
  params: Partial<RobotParams>,
  program: Control,
  at = 0,
): Run {
  const all = { ...ROBOT, ...params };
  const [x, y, th] = pointOn(track, at);
  return {
    params: all,
    control: program,
    track,
    state: robotAt(x, y, th, all),
    side: 0,
    duty: [0, 0],
    read: all.offsets.map(() => 0),
    owed: 0,
    ticks: 0,
    at,
    distance: 0,
    off: 0,
    worst: 0,
  };
}

/**
 * Moves a run on by `dt` seconds, in whole physics steps; what's left over
 * waits, so the frame rate can't change the result.
 */
export function advance(r: Run, dt: number, power = true) {
  r.owed += dt;
  while (r.owed >= DT) {
    r.owed -= DT;
    if (r.ticks++ % EVERY === 0) {
      r.read = readSensors(r.state, r.params, r.track);
      const next = control(r.control, r.side, r.read, r.params);
      r.side = next.side;
      r.duty = power ? next.duty : [0, 0];
      const here = nearest(r.track, r.state.x, r.state.y);
      let moved = here.s - r.at;
      // Past the finish, the distance along the track starts again from 0.
      if (moved > r.track.length / 2) moved -= r.track.length;
      if (moved < -r.track.length / 2) moved += r.track.length;
      r.at = here.s;
      r.distance += moved;
      r.off = Math.abs(here.d);
      r.worst = Math.max(r.worst, r.off);
    }
    r.state = step(r.state, r.duty, r.params, DT);
  }
}

/** Speed of each wheel over the ground, left first. */
export const wheelSpeeds = ({ state, params }: Run) =>
  [
    state.v - (state.w * params.track) / 2,
    state.v + (state.w * params.track) / 2,
  ] as const;

export type Call = { t: number; is: "running" | "lost" | "cut" | "clean" };

/** Metres from the line: further than this is cutting corners. */
export const WIDE = 0.03;
/** And further than this, it has lost it. */
const LOST = 0.12;

/** Watches a lap and says how it ended. */
export function referee() {
  let [far, since, t] = [0, 0, 0];
  return (r: Run, dt: number): Call => {
    t += dt;
    if (r.distance > far + 0.02) {
      far = r.distance;
      since = t;
    }
    // Well off the line, or going round in circles.
    if (r.off > LOST || t - since > 1.6) return { t, is: "lost" };
    if (r.distance < r.track.length) return { t, is: "running" };
    return { t, is: r.worst > WIDE ? "cut" : "clean" };
  };
}
