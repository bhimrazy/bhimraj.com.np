import * as THREE from "three";
import { advance, begin, STEER } from "@/lib/lab/run";
import { about } from "../about";
import type { StepScene } from "../bench";
import type { View } from "../camera";
import { createRobot } from "../robot";
import { createTrack } from "../track";
import {
  lamps,
  line,
  moving,
  OVERHEAD,
  PAPER,
  pose,
  roll,
  START,
} from "./driving";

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

/** How many to look at before going on. */
const ENOUGH = 3;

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
  /** From the same side, so it is still clear which part this is. */
  const closeUp = (key: string): View => {
    const long = bot.pieces[key].size.getSize(new THREE.Vector3()).length();
    return {
      at: bot.spot(key).toArray(),
      from: LOW.includes(key) ? [0.7, 0.34, 1] : home.from,
      w: long * 1.5 + 12,
      h: long + 7,
    };
  };

  /** The parts looked at. */
  const met = new Set<string>();
  const enough = () => met.size >= ENOUGH;
  const guide = () => {
    const rest = NAMED.map(({ key }) => key).filter((key) => !met.has(key));
    if (met.size === 0)
      return s.now("Tap any part to see what it does.", ...rest);
    if (enough())
      return s.now(
        rest.length > 0
          ? "Switch it on, or tap another part."
          : "Switch it on and watch a lap.",
        "switch",
      );
    const more = ENOUGH - met.size;
    s.now(
      more === 1 ? "Tap one more part." : `Tap ${more} more parts.`,
      ...rest,
    );
  };

  /** Once they know a few parts, or it would be the thing to press. */
  const offerSwitch = () =>
    s.labels.control({
      id: "switch",
      text: () => "Switch on",
      at: () => bot.spot("switch"),
      off: [-40, -150],
      hit: bot.hit("switch"),
      press: watch,
    });

  const look = () => {
    s.say();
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
        tone: "big",
        at: () => bot.spot(piece(key)),
        off: [...off],
        hit: bot.hit(piece(key), ...more),
        card: () => about[key],
        opened(open) {
          s.look(open ? closeUp(piece(key)) : home, { seconds: 0.8 });
          if (!open || met.has(key)) return;
          const before = enough();
          met.add(key);
          if (enough() && !before) {
            s.solved();
            offerSwitch();
          }
          guide();
        },
      });
    if (enough()) offerSwitch();
    s.acts();
    guide();
  };
  const watch = () => {
    s.labels.clear();
    bot.power(true);
    s.sound.play("switch");
    s.now("Watch it follow the line.");
    s.look(OVERHEAD, { seconds: 1.4 });
    let on = true;
    s.run((dt) => {
      if (!on && !moving(r)) return false;
      advance(r, dt, on);
      pose(bot, r);
      roll(s, bot, r, dt);
      lamps(bot, r);
      if (on && r.distance > r.track.length) {
        on = false;
        s.now("Press Next, or go back to the parts.");
        s.say(
          "ok",
          "Once round the track",
          "The sensors look for the line, the microcontroller decides, and the driver turns the two wheels. Next, you find out how each step works.",
        );
      }
      return true;
    });
    s.acts({ text: "Back to the parts", run: look });
  };
  look();
  s.look(home, { cut: true });
};
