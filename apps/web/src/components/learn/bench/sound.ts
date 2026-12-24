/**
 * The bench's sounds, made as they play, so there is nothing to download. A
 * sound means the circuit changed, so picking up and putting down are silent.
 * No music: it gets in the way of learning (Moreno & Mayer, 2000).
 */
type Cue =
  "lift" | "seat" | "rest" | "plug" | "unplug" | "switch" | "burn" | "done";
type Rig = ReturnType<typeof open>;

/** Seconds of quiet before the audio device is let go. */
const REST = 4;
/** One chord, so sounds that follow each other agree. */
const [G3, D4, G4, B4, D5] = [196, 294, 392, 494, 587];
/** A small motor hums at this many times its wheel's turning: gears × commutator. */
const HUM = 48 * 3;
/** Overtones of a wooden bar: how high, how loud, how long. The high ones die first. */
const WOOD = [
  [1, 1, 1],
  [2.76, 0.22, 0.4],
  [5.4, 0.05, 0.2],
];

/** A little different every time, or repeats grate. */
const about = (n: number, by: number) => n * (1 + by * (2 * Math.random() - 1));

function open() {
  const ctx = new AudioContext();
  const hiss = (seconds: number, shape = (_: number) => 1) => {
    const n = Math.round(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++)
      data[i] = (Math.random() * 2 - 1) * shape(1 - i / n);
    return buffer;
  };
  const out = ctx.createGain();
  out.gain.value = 0.4;
  out.connect(ctx.destination);
  // Takes the edge off everything, then adds a little of a small room.
  const soft = ctx.createBiquadFilter();
  soft.frequency.value = 3200;
  const room = ctx.createConvolver();
  room.buffer = hiss(0.2, (k) => k ** 4);
  const echo = ctx.createGain();
  echo.gain.value = 0.18;
  soft.connect(out);
  soft.connect(room).connect(echo).connect(out);
  return { ctx, out, to: soft, noise: hiss(1) };
}

/** Swells to `level` over `rise` seconds, then dies away: no edge at either end. */
function swell(
  { ctx, to }: Rig,
  t: number,
  rise: number,
  seconds: number,
  level: number,
) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + rise + seconds);
  gain.connect(to);
  return gain;
}

/** A motor getting going. It fades within two seconds: a hum that stays wears you out. */
function whirr({ ctx, to, noise }: Rig) {
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(0.09, t, 0.08);
  gain.gain.setTargetAtTime(0, t + 0.5, 0.4);
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 2;
  const tone = ctx.createOscillator();
  const low = ctx.createGain();
  low.gain.value = 0.12;
  air.connect(band).connect(gain).connect(to);
  tone.connect(low).connect(gain);
  air.start(t, Math.random());
  tone.start(t);
  const end = t + 3;
  for (const source of [air, tone]) source.stop(end);
  return {
    turn(speed: number) {
      if (ctx.currentTime > end) return;
      const pitch = (Math.abs(speed) * HUM) / (2 * Math.PI);
      tone.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.05);
      band.frequency.setTargetAtTime(250 + pitch * 1.5, ctx.currentTime, 0.05);
    },
    stop: () => gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04),
  };
}

export function createSound(on: boolean) {
  let rig: Rig | null = null;
  let whirrs: ReturnType<typeof whirr>[] = [];
  let turning = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Browsers allow sound only from a press or a key, so this is called on each. */
  function wake() {
    if (!on) return;
    rig ??= open();
    const { ctx } = rig;
    if (ctx.state !== "running") ctx.resume();
    clearTimeout(timer);
    timer = setTimeout(() => ctx.suspend(), REST * 1000);
  }
  function close() {
    clearTimeout(timer);
    const old = rig;
    rig = null;
    whirrs = [];
    turning = false;
    if (!old) return;
    // Cutting a sound off dead makes a click.
    old.out.gain.setTargetAtTime(0, old.ctx.currentTime, 0.01);
    setTimeout(() => old.ctx.close(), 60);
  }

  /** Wood tapped with something soft. */
  function tap(note: number, seconds: number, level: number, after = 0) {
    if (!rig) return;
    const t = rig.ctx.currentTime + after;
    const [pitch, loud] = [about(note, 0.012), about(level, 0.12)];
    for (const [high, much, long] of WOOD) {
      const tone = rig.ctx.createOscillator();
      tone.frequency.value = pitch * high;
      const rings = seconds * long;
      tone.connect(swell(rig, t, 0.006, rings, loud * about(much, 0.2)));
      tone.start(t);
      tone.stop(t + 0.01 + rings);
    }
  }
  /** Dark noise: legs sliding in, a puff of smoke. */
  function puff(pitch: number, rise: number, seconds: number, level: number) {
    if (!rig) return;
    const t = rig.ctx.currentTime;
    const air = rig.ctx.createBufferSource();
    air.buffer = rig.noise;
    const band = rig.ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = about(pitch, 0.08);
    air.connect(band).connect(swell(rig, t, rise, seconds, level));
    air.start(t, Math.random() * 0.5);
    air.stop(t + rise + seconds);
  }
  const cues: Partial<Record<Cue, () => void>> = {
    // The part takes a moment to go down, so the tap waits for it.
    seat() {
      puff(900, 0.03, 0.05, 0.12);
      tap(D5, 0.14, 0.14, 0.07);
    },
    plug() {
      puff(700, 0.01, 0.06, 0.12);
      tap(G4, 0.12, 0.11);
      tap(D5, 0.2, 0.13, 0.08);
    },
    unplug() {
      tap(D5, 0.12, 0.08);
      tap(G4, 0.2, 0.11, 0.08);
    },
    switch() {
      tap(B4, 0.06, 0.09);
      tap(G4, 0.13, 0.15, 0.05);
    },
    burn() {
      puff(420, 0.015, 0.4, 0.3);
      tap(D4, 0.25, 0.14);
      tap(G3, 0.45, 0.16, 0.12);
    },
    done() {
      tap(G4, 0.6, 0.1);
      tap(B4, 0.6, 0.1, 0.11);
      tap(D5, 1, 0.11, 0.22);
    },
  };

  return {
    wake,
    play(cue: Cue) {
      wake();
      cues[cue]?.();
    },
    /** How fast each wheel turns now, in rad/s. None: silence. */
    motors(...wheels: number[]) {
      const now = on && wheels.some((w) => Math.abs(w) > 0.3);
      if (now && !turning) {
        wake();
        whirrs = wheels.flatMap(() => (rig ? whirr(rig) : []));
      }
      if (now) for (const [i, w] of whirrs.entries()) w.turn(wheels[i] ?? 0);
      else for (const w of whirrs.splice(0)) w.stop();
      turning = now;
    },
    turn(to: boolean) {
      on = to;
      if (on) wake();
      else close();
    },
    close,
  };
}
export type Sound = ReturnType<typeof createSound>;
