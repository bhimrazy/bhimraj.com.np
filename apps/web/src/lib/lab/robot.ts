/**
 * Physics of a two-wheel line follower: motors, driver, battery, tyres and
 * track. Pure. SI units; x forward, y to the left, angles counter-clockwise.
 */
const G = 9.81;

type Motor = {
  /** Winding resistance, ohms. */
  R: number;
  /** Volts per rad/s, at the wheel shaft. */
  Ke: number;
  /** N·m per amp at the wheel shaft, gearbox losses included. */
  Kt: number;
  /** Running friction, as amps. */
  i0: number;
  /** Friction to start from rest, as amps. */
  iBreak: number;
  /** Rotor inertia seen at the shaft, kg·m². Assumed. */
  J: number;
};
type Driver = {
  /** Fixed drop, volts. */
  Von: number;
  /** Resistance on top of it, ohms. */
  Ron: number;
};
type Battery = { Voc: number; Rint: number };

export type RobotParams = {
  mass: number;
  inertia: number;
  wheelR: number;
  /** Distance between the wheels. */
  track: number;
  /** Rolling resistance and tyre grip. */
  crr: number;
  mu: number;
  motor: Motor;
  driver: Driver;
  battery: Battery;
  /** -1 for a motor whose leads turn it the other way. */
  polarity: [number, number];
  /** Sensor bar's distance in front of the axle. */
  ahead: number;
  /** Sensor positions, left positive. */
  offsets: number[];
};

export type RobotState = {
  x: number;
  y: number;
  th: number;
  v: number;
  w: number;
  vBat: number;
};

// Adafruit 3777: 6 V, 250 rpm, 160 mA free, 1.5 A and 0.8 kgf·cm stalled.
const TT: Motor = {
  R: 4,
  Ke: (6 - 4 * 0.16) / ((250 * 2 * Math.PI) / 60),
  Kt: (0.8 * 0.0980665) / (1.5 - 0.16),
  i0: 0.16,
  iBreak: 0.208,
  J: 9e-5,
};
/** ST's L298 datasheet: 1.8 to 3.2 V lost at 1 A. */
export const L298: Driver = { Von: 1.4, Ron: 1.15 };
const TWO_LI_ION: Battery = { Voc: 7.4, Rint: 0.2 };

/** The parts on the bench. The scene draws these, so the physics runs these. */
export const ROBOT: RobotParams = {
  mass: 0.5,
  inertia: 0.0018,
  wheelR: 0.0325,
  track: 0.13,
  crr: 0.02,
  mu: 0.7,
  motor: TT,
  driver: L298,
  battery: TWO_LI_ION,
  polarity: [1, 1],
  ahead: 0.08,
  offsets: [0.019, 0.0095, 0, -0.0095, -0.019],
};

export const robotAt = (
  x: number,
  y: number,
  th: number,
  p: RobotParams,
): RobotState => ({ x, y, th, v: 0, w: 0, vBat: p.battery.Voc });

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Amps for the board and sensors. */
const IDLE = 0.06;

/** One physics step. `duty` is -1..1 per wheel, left first. */
export function step(
  s: RobotState,
  duty: [number, number],
  p: RobotParams,
  dt: number,
): RobotState {
  const { motor: m, driver: d, battery: b, wheelR: r } = p;
  const half = p.track / 2;
  const dL = clamp(duty[0], -1, 1) * p.polarity[0];
  const dR = clamp(duty[1], -1, 1) * p.polarity[1];
  let uL = s.v - s.w * half;
  let uR = s.v + s.w * half;
  const eL = (m.Ke * uL) / r;
  const eR = (m.Ke * uR) / r;
  const Rt = m.R + d.Ron;

  // Battery and motors are one linear circuit once we know which way each
  // half of the driver conducts.
  const way = (a: number) => (Math.abs(a) <= d.Von ? 0 : Math.sign(a));
  const gL = way(dL * s.vBat - eL);
  const gR = way(dR * s.vBat - eR);
  const A = (gL ? (dL * dL) / Rt : 0) + (gR ? (dR * dR) / Rt : 0);
  const C =
    (gL ? (dL * (eL + gL * d.Von)) / Rt : 0) +
    (gR ? (dR * (eR + gR * d.Von)) / Rt : 0);
  const vBat = Math.min(
    b.Voc,
    (b.Voc - b.Rint * (IDLE - C)) / (1 + b.Rint * A),
  );
  const amps = (duty: number, e: number, g: number) =>
    g ? (duty * vBat - e - g * d.Von) / Rt : 0;

  // Wheel forces, limited by tyre grip.
  const M = p.mass + (2 * m.J) / (r * r);
  const I = p.inertia + (2 * m.J * half * half) / (r * r);
  const grip = (p.mu * p.mass * G) / 2;
  const fL = clamp((m.Kt * amps(dL, eL, gL)) / r, -grip, grip);
  const fR = clamp((m.Kt * amps(dR, eR, gR)) / r, -grip, grip);
  let v = s.v + ((fL + fR) / M) * dt;
  let w = s.w + (((fR - fL) * half) / I) * dt;

  // Dry friction: a push that may stop a wheel but never reverses it. The two
  // wheels share one body, so a few rounds settle them together.
  const roll = (p.crr * p.mass * G) / 2;
  const cap = (u: number) =>
    ((m.Kt * (Math.abs(u) < 1e-4 ? m.iBreak : m.i0)) / r + roll) * dt;
  const capL = cap(uL);
  const capR = cap(uR);
  const k = 1 / M + (half * half) / I;
  let jL = 0;
  let jR = 0;
  for (let n = 0; n < 4; n++) {
    uL = v - w * half;
    let j = clamp(jL - uL / k, -capL, capL);
    v += (j - jL) / M;
    w -= ((j - jL) * half) / I;
    jL = j;
    uR = v + w * half;
    j = clamp(jR - uR / k, -capR, capR);
    v += (j - jR) / M;
    w += ((j - jR) * half) / I;
    jR = j;
  }

  const th = s.th + w * dt;
  const mid = (s.th + th) / 2;
  return {
    x: s.x + v * Math.cos(mid) * dt,
    y: s.y + v * Math.sin(mid) * dt,
    th,
    v,
    w,
    vBat,
  };
}

type Segment = {
  x: number;
  y: number;
  th: number;
  len: number;
  /** Curvature; 0 on a straight. */
  k: number;
  /** Distance along the track where it starts. */
  s0: number;
};
export type Track = { segments: Segment[]; length: number; width: number };

function makeTrack(
  pieces: [len: number, turn: number][],
  width: number,
): Track {
  const segments: Segment[] = [];
  let [x, y, th, s0] = [0, 0, 0, 0];
  for (const [len, turn] of pieces) {
    const k = turn / len;
    segments.push({ x, y, th, len, k, s0 });
    if (k) {
      x += (Math.sin(th + turn) - Math.sin(th)) / k;
      y -= (Math.cos(th + turn) - Math.cos(th)) / k;
    } else {
      x += len * Math.cos(th);
      y += len * Math.sin(th);
    }
    th += turn;
    s0 += len;
  }
  return { segments, length: s0, width };
}

/** L-shaped loop, 1.6 × 1.3 m, in 19 mm tape: five left corners, one right. */
export function loopTrack(): Track {
  const r = 0.15;
  const quarter = Math.PI / 2;
  const left: [number, number] = [r * quarter, quarter];
  const right: [number, number] = [r * quarter, -quarter];
  const edge = (len: number): [number, number] => [len - 2 * r, 0];
  // The first edge is split so a lap starts in the middle of it.
  const half: [number, number] = [0.8 - r, 0];
  return makeTrack(
    [
      half,
      left,
      edge(0.7),
      left,
      edge(0.7),
      right,
      edge(0.6),
      left,
      edge(0.9),
      left,
      edge(1.3),
      left,
      half,
    ],
    0.019,
  );
}

/** Place and heading at a distance along the track. */
export function pointOn(
  t: Track,
  at: number,
): [x: number, y: number, th: number] {
  const last = t.segments[t.segments.length - 1];
  const g = t.segments.find((q) => at < q.s0 + q.len) ?? last;
  const s = at - g.s0;
  const a = g.th + s * g.k;
  return g.k
    ? [
        g.x + (Math.sin(a) - Math.sin(g.th)) / g.k,
        g.y - (Math.cos(a) - Math.cos(g.th)) / g.k,
        a,
      ]
    : [g.x + s * Math.cos(g.th), g.y + s * Math.sin(g.th), a];
}

/** Nearest point on the line: distance (positive to its left) and place. */
export function nearest(
  t: Track,
  px: number,
  py: number,
): { d: number; s: number } {
  let best = Number.POSITIVE_INFINITY;
  let found = { d: 0, s: 0 };
  for (const g of t.segments) {
    const [dx, dy] = [px - g.x, py - g.y];
    const [c, n] = [Math.cos(g.th), Math.sin(g.th)];
    // The point as seen from the segment's start.
    const fx = dx * c + dy * n;
    const fy = dy * c - dx * n;
    let s = clamp(fx, 0, g.len);
    let dist = Math.hypot(fx - s, fy);
    let side = fy;
    if (g.k) {
      const R = 1 / g.k;
      const a = Math.atan2(fx, (R - fy) * Math.sign(R));
      s = clamp(a * Math.abs(R), 0, g.len);
      const qx = Math.sin(s * g.k) * R;
      const qy = R - Math.cos(s * g.k) * R;
      dist = Math.hypot(fx - qx, fy - qy);
      side = (fy - qy) * Math.cos(s * g.k) - (fx - qx) * Math.sin(s * g.k);
    }
    if (dist < best) {
      best = dist;
      found = { d: side > 0 ? -dist : dist, s: g.s0 + s };
    }
  }
  return found;
}

/** Darkness 0..1 under each sensor. The spot is 5 mm wide, so edges are soft. */
export function readSensors(s: RobotState, p: RobotParams, t: Track): number[] {
  const [c, n] = [Math.cos(s.th), Math.sin(s.th)];
  return p.offsets.map((o) => {
    const x = s.x + p.ahead * c - o * n;
    const y = s.y + p.ahead * n + o * c;
    const { d } = nearest(t, x, y);
    return clamp((t.width / 2 - Math.abs(d)) / 0.005 + 0.5, 0, 1);
  });
}

export type Control =
  | { kind: "open"; duty: [number, number] }
  /** Steers by how far the line is from the middle sensor. */
  | { kind: "steer"; base: number; gain: number };

/** `side`: where the line was last seen, for when no sensor sees it. */
export function control(
  c: Control,
  side: number,
  read: number[],
  p: RobotParams,
): { side: number; duty: [number, number] } {
  if (c.kind === "open") return { side, duty: c.duty };
  let sum = 0;
  let moment = 0;
  for (const [i, dark] of read.entries()) {
    sum += dark;
    moment += dark * p.offsets[i];
  }
  const seen = sum > 0.2;
  const off = seen ? moment / sum : side * Math.max(...p.offsets);
  const turn = c.gain * off;
  return {
    side: seen && Math.abs(off) > 1e-4 ? Math.sign(off) : side,
    duty: [clamp(c.base - turn, 0, 1), clamp(c.base + turn, 0, 1)],
  };
}
