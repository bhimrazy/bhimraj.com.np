import { describe, expect, test } from "vitest";
import { ROBOT as WIRES } from "@/lib/lab/circuit";
import { control, L298, ROBOT, robotAt, step } from "@/lib/lab/robot";
import { advance, begin, referee, STEER } from "@/lib/lab/run";

const lap = (cm: number, fps = 60, program = STEER) => {
  const run = begin({ ahead: cm / 100 }, program, 0.3);
  const judge = referee();
  for (;;) {
    advance(run, 1 / fps);
    const call = judge(run, 1 / fps);
    if (call.is !== "running") return { ...call, worst: run.worst * 100 };
  }
};

describe("how far ahead the sensors sit", () => {
  test("the physics runs the driver that is drawn", () => {
    expect(ROBOT.driver).toBe(L298);
    // Only the L298 board has this terminal.
    expect(WIRES.some((w) => w.to === "drv.+12V")).toBe(true);
  });

  test.each([4, 6])("%i cm loses the line", (cm) => {
    expect(lap(cm).is).toBe("lost");
  });

  test.each([8, 10])("%i cm gives a clean lap", (cm) => {
    expect(lap(cm).is).toBe("clean");
  });

  test("15 cm gets round but swings well inside the corners", () => {
    const far = lap(15);
    expect(far.is).toBe("cut");
    expect(far.worst).toBeGreaterThan(5);
  });

  test("at 45% power even 4 cm gets round", () => {
    expect(lap(4, 60, { ...STEER, base: 0.45 }).is).toBe("clean");
  });

  test.each([4, 8, 15])(
    "a slow and a fast screen see the same at %i cm",
    (cm) => {
      const [slow, fast] = [lap(cm, 20), lap(cm, 144)];
      expect(slow.is).toBe(fast.is);
      // A lost run stops at the next frame, wherever the robot has got to.
      if (slow.is !== "lost")
        expect(Math.abs(slow.worst - fast.worst)).toBeLessThan(0.05);
    },
  );
});

describe("the robot itself", () => {
  const drive = (polarity: [number, number], seconds = 1) => {
    const run = begin({ polarity }, { kind: "open", duty: [0.65, 0.65] });
    advance(run, seconds);
    return run.state;
  };

  test("both motors forward: it drives straight", () => {
    const { v, w } = drive([1, 1]);
    expect(v).toBeGreaterThan(0.2);
    expect(Math.abs(w)).toBeLessThan(1e-6);
  });

  test("one motor reversed: it spins on the spot", () => {
    const { x, y, w } = drive([-1, 1]);
    expect(Math.hypot(x, y)).toBeLessThan(0.01);
    expect(Math.abs(w)).toBeGreaterThan(2);
  });

  test("when the power is cut it rolls to a stop", () => {
    const run = begin({}, { kind: "open", duty: [0.65, 0.65] });
    advance(run, 1);
    expect(run.state.v).toBeGreaterThan(0.1);
    advance(run, 1, false);
    expect(run.state.v).toBeCloseTo(0, 6);
  });

  test("going round in circles counts as lost", () => {
    const run = begin(
      { polarity: [-1, 1] },
      { kind: "open", duty: [0.65, 0.65] },
    );
    const judge = referee();
    advance(run, 1);
    expect(judge(run, 1).is).toBe("running");
    advance(run, 1);
    expect(judge(run, 1).is).toBe("lost");
  });

  test("off the line, it turns towards the side it last saw it on", () => {
    const [left, right] = control(STEER, 1, [0, 0, 0, 0, 0], ROBOT).duty;
    expect(left).toBeLessThan(right);
  });

  test("steps four times smaller give the same speed", () => {
    const speed = (dt: number) => {
      let s = robotAt(0, 0, 0, ROBOT);
      for (let i = 0; i < 1 / dt; i++) s = step(s, [0.65, 0.65], ROBOT, dt);
      return s.v;
    };
    expect(speed(0.001)).toBeCloseTo(speed(0.00025), 3);
  });
});
