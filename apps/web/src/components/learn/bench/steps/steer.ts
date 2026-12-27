import { readSensors } from "@/lib/lab/robot";
import { advance, begin, STEER, wheelSpeeds } from "@/lib/lab/run";
import type { StepScene } from "../bench";
import type { View } from "../camera";
import { createRobot } from "../robot";
import { createTrack } from "../track";
import { createTrail } from "../trail";
import {
  lamps,
  line,
  moving,
  ORANGE,
  PAPER,
  pose,
  roll,
  START,
} from "./driving";

type Side = "left" | "right";
const SIDES = [
  { side: "left", wheel: "wheelL", motor: "motorL", off: [-96, -30] },
  { side: "right", wheel: "wheelR", motor: "motorR", off: [96, -30] },
] as const;
const other = (side: Side): Side => (side === "left" ? "right" : "left");

/** How far beside the line it starts, metres: the two outer sensors see it. */
const BESIDE = 0.017;
/** Slowed down, so there is time to look from the sensors to the wheels: most of all in the first turn, the one they chose. */
const [TURNING, PACE] = [0.2, 0.4];
/** Seconds of driving: the first turn, and until it has settled on the line. */
const [TURN, FOUND] = [0.4, 1.2];
/** Metres from the line that show it won't. */
const LOST = 0.08;
/** Wheel speeds closer than this, metres a second, count as the same. */
const EVEN = 0.03;

export const steer: StepScene = (s) => {
  s.world.add(createTrack(line).translateY(PAPER));
  const bot = createRobot(8);
  const trail = createTrail({
    color: ORANGE,
    width: 1.1,
    layer: 1,
    height: PAPER + 0.02,
  });
  s.world.add(bot.root, trail.mesh);

  /** Where the line is, seen from the robot. */
  let seen: Side = "left";
  /** The sides they have got right. One could be a lucky guess. */
  const right = new Set<Side>();
  /**
   * The robot's own program slows the wheel on the line's side. The wrong
   * answer is the same program with its sign turned round.
   */
  const fresh = (slow = seen) => {
    const r = begin(
      { ahead: 0.08 },
      { ...STEER, base: 0.5, gain: slow === seen ? 4 : -4 },
      START,
    );
    r.state.y += seen === "left" ? -BESIDE : BESIDE;
    r.read = readSensors(r.state, r.params, r.track);
    return r;
  };
  let r = fresh();

  /** From behind, so its left is the learner's left. */
  const behind = (): View => {
    const { x, z } = bot.root.position;
    return {
      at: [x + 6, 2, z],
      from: [-0.8, 1, 0],
      w: 60,
      h: 31,
      tall: { at: [x + 5, 2, z], w: 32 },
    };
  };
  const readout = () =>
    s.labels.readout(
      {
        id: "sees",
        text: "Sensors",
        at: () => bot.spot("sensors"),
        off: [0, -118],
      },
      () => r.read,
    );

  const ask = (cut = false) => {
    s.labels.clear();
    s.acts();
    s.say();
    trail.reset();
    bot.power(false);
    r = fresh();
    pose(bot, r);
    lamps(bot, r);
    readout();
    for (const { side, wheel, motor, off } of SIDES)
      s.labels.control({
        id: side,
        text: () => (side === "left" ? "Left wheel" : "Right wheel"),
        at: () => bot.spot(wheel),
        off: [...off],
        hit: bot.hit(wheel, motor),
        press: () => drive(side),
      });
    s.now(`The line is on its ${seen}. Slow which wheel?`, "left", "right");
    s.look(behind(), { cut });
    s.run(null);
  };
  const drive = (slow: Side) => {
    s.labels.clear();
    s.say();
    readout();
    const { wheel, off } = SIDES[slow === "left" ? 0 : 1];
    const unmark = s.labels.note({
      id: "slow",
      text: "Slower",
      at: () => bot.spot(wheel),
      off: [...off],
    });
    s.now("Watch the sensors and the wheels.");
    s.sound.play("switch");
    bot.power(true);
    r = fresh(slow);
    let t = 0;
    let on = true;
    let turning = false;
    s.run((dt) => {
      if (!on && !moving(r)) return false;
      const time = dt * (t < TURN ? TURNING : PACE);
      t += time;
      advance(r, time, on);
      const [left, right] = wheelSpeeds(r);
      const slower = (slow === "left" ? right - left : left - right) > EVEN;
      // After its turn it corrects both ways, so the mark would be wrong.
      if (on && turning && !slower) unmark();
      turning = slower;
      pose(bot, r);
      roll(s, bot, r, time);
      lamps(bot, r);
      const { x, z } = bot.root.position;
      s.chase([x + 6, 2, z], null, dt);
      trail.add(r.state.x * 100, -r.state.y * 100, r.state.th);
      if (on && (t > FOUND || r.off > LOST)) {
        on = false;
        tell(slow);
      }
      return true;
    });
  };
  const tell = (slow: Side) => {
    if (slow === seen) {
      right.add(seen);
      const both = right.size === SIDES.length;
      if (both) s.solved();
      s.acts({
        text: "Try the other side",
        main: !both,
        run() {
          seen = other(seen);
          ask();
        },
      });
      s.now(
        both
          ? "Press Next, or try the other side."
          : "Now try it with the line on the other side.",
      );
      return s.say(
        "ok",
        "Yes: it turns back to the line",
        "A robot turns towards its slower wheel. Its program checks the sensors 100 times a second and slows the wheel on the line's side.",
      );
    }
    s.acts({ text: "Try again", run: () => ask(), main: true });
    s.now("Put it back and try the other wheel.");
    s.say(
      "bad",
      "It turns away from the line",
      `A robot turns towards its slower wheel. This one turned ${slow}, but the line was on its ${seen}.`,
    );
  };
  ask(true);
};
