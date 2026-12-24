import * as THREE from "three";
import { advance, begin, STEER } from "@/lib/lab/run";
import { about } from "../about";
import type { StepScene } from "../bench";
import type { View } from "../camera";
import { createRobot } from "../robot";
import { createTrack } from "../track";
import { lamps, line, OVERHEAD, PAPER, pose, roll, START } from "./driving";

/** The parts worth naming: what else opens the same card, and where the label sits in pixels. */
const NAMED = [
  { key: "battery", with: [], off: [-120, -70] },
  { key: "driver", with: [], off: [0, -120] },
  { key: "controller", with: [], off: [120, -80] },
  { key: "sensors", with: [], off: [-60, 110] },
  { key: "motor", with: ["motorL", "wheelL", "wheelR"], off: [-10, 130] },
  { key: "caster", with: [], off: [90, 84] },
] as const;
const piece = (key: string) => (key === "motor" ? "motorR" : key);

/** Hidden under the plate from above. */
const LOW = ["caster", "sensors"];

export const robot: StepScene = (s) => {
  s.world.add(createTrack(line).translateY(PAPER));
  const bot = createRobot(8);
  s.world.add(bot.root);
  const fresh = () => begin({ ahead: 0.08 }, STEER, START);
  let r = fresh();
  pose(bot, r);
  bot.root.updateMatrixWorld(true);
  const { x, z } = bot.root.position;
  const home: View = {
    at: [x, 4.6, z],
    from: [0.5, 0.62, 1],
    w: 34,
    h: 21,
    tall: { w: 27 },
  };
  const closeUp = (key: string): View => {
    const long = bot.pieces[key].size.getSize(new THREE.Vector3()).length();
    return {
      at: bot.spot(key).toArray(),
      from: LOW.includes(key) ? [0.7, 0.16, 1] : [0.45, 0.7, 1],
      w: long * 1.7 + 5,
      h: long * 1.1 + 4,
    };
  };

  /** Anything looked at, or a lap watched. */
  let begun = false;
  const guide = () =>
    begun
      ? s.now("Tap another part, or switch it on.", "switch")
      : s.now(
          "Tap any part to see what it does.",
          ...NAMED.map(({ key }) => key),
        );
  const start = () => {
    begun = true;
    s.solved();
  };

  const look = () => {
    s.run(null);
    r = fresh();
    pose(bot, r);
    lamps(bot);
    bot.power(false);
    s.look(home);
    for (const { key, with: more, off } of NAMED)
      s.labels.tag({
        id: key,
        text: about[key].title,
        big: true,
        at: () => bot.spot(piece(key)),
        off: [...off],
        hit: bot.hit(piece(key), ...more),
        card: () => about[key],
        opened(open) {
          s.look(open ? closeUp(piece(key)) : home, { seconds: 0.8 });
          if (!open || begun) return;
          start();
          guide();
        },
      });
    s.labels.control({
      id: "switch",
      text: () => "Switch on",
      at: () => bot.spot("switch"),
      off: [-40, -150],
      hit: bot.hit("switch"),
      press: watch,
    });
    s.acts();
    guide();
  };
  const watch = () => {
    s.labels.clear();
    start();
    bot.power(true);
    s.sound.play("switch");
    s.now("Watch it follow the line.");
    s.look(OVERHEAD, { seconds: 1.4 });
    s.run((dt) => {
      advance(r, dt);
      pose(bot, r);
      roll(s, bot, r, dt);
      lamps(bot, r);
      return true;
    });
    s.acts({ text: "Back to the parts", run: look });
  };
  look();
  s.look(home, { cut: true });
};
