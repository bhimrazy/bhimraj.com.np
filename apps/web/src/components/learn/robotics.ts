import { courseHref } from "./catalog";
import { robotLab } from "./labs";

/**
 * The robotics lab's words. The page prints them for readers, search and
 * browsers without WebGL; the lab shows them beside the scene.
 */
type LabStep = {
  /** Used in saved progress, analytics and links; don't rename once live. */
  id: string;
  name: string;
  question: string;
  /** The one thing to know before starting. */
  given: string;
  /** What to mind with real parts. One line on a phone. */
  care?: string;
  answer: string;
};

export const lab = {
  ...robotLab,
  path: courseHref(robotLab),
  steps: [
    {
      id: "robot",
      name: "Robot parts",
      question: "What parts does a line follower need?",
      given:
        "It follows a black line on white paper. In the next lessons you wire it and set it up, one part at a time.",
      answer:
        "A battery, a power switch, a motor driver, a microcontroller, five infrared (IR) sensors, two gear motors with wheels, and a ball caster. You meet each one when the robot needs it.",
    },
    {
      id: "led",
      name: "LED and resistor",
      question: "Which resistor keeps the LED safe?",
      given: "A red LED can take 20 milliamps (mA), no more.",
      care: "Unplug USB before you move a wire.",
      answer:
        "A red LED takes about 2 V, and 20 mA at most. From 5 V, 220 Ω lets 13.6 mA through: bright and safe. 10 Ω lets through many times the limit and the LED dies. The long leg faces the 5 V side, or nothing flows.",
    },
    {
      id: "motor",
      name: "Motor and driver",
      question: "Why does a motor need a driver?",
      given: "The motor's two leads are loose. Where do they go?",
      care: "Switch off before you move a wire.",
      answer:
        "Because it needs more current than a microcontroller's pin can give. Even stopped, a motor asks for several times the pin's 40 mA limit, and still doesn't turn. A driver passes the battery's current on when a pin tells it to, as long as the two boards share a ground.",
    },
    {
      id: "straight",
      name: "Motor direction",
      question: "Will this robot drive straight?",
      given: "Both motors are wired the same way round.",
      care: "Lift the wheels off the table first.",
      answer:
        "No, it spins on the spot. Both motors turn the same way, but they face opposite ways, so one wheel rolls forward and the other back. Swap the two leads of one motor and it drives straight. The program can make the same swap.",
    },
    {
      id: "follow",
      name: "Line following",
      question: "How far ahead should the sensors be?",
      given: "They start 4 cm ahead of the wheels.",
      care: "Take the cells out when you finish.",
      answer:
        "With this robot at this speed, sensors 4 cm ahead of the wheels see the line too late and it swings off. At 8 cm it laps cleanly. At 15 cm it gets round, but its wheels cut the corners by more than 5 cm. Driving slower helps too: at 45% power instead of 65%, even 4 cm gets round.",
    },
  ] satisfies LabStep[] as LabStep[],
};

export const recap = {
  title: "It follows the line",
  given: "To build one for real, start with the parts list on the page.",
  learned: {
    head: "What you worked out",
    body: "A resistor sets an LED's current. A pin signals and a driver powers. Boards that talk share a ground. Mirrored motors need swapped leads. Sensors have to look far enough ahead.",
  },
};
