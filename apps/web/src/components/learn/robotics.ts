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
        "It follows a black line on white paper. The next lessons show how it works, one part at a time.",
      answer:
        "A battery, a power switch, a motor driver, a microcontroller, five infrared (IR) sensors, two gear motors with wheels, and a ball caster.",
    },
    {
      id: "led",
      name: "LED and resistor",
      question: "Which resistor lights the LED safely?",
      given:
        "Volts (V) push current round a circuit. Resistors, marked in ohms (Ω), hold it back. This LED is made for 20 milliamps (0.02 A) or less.",
      care: "Unplug USB before each change, as the lab does.",
      answer:
        "220 Ω is the brightest safe one here. A red LED takes about 2 V of the 5 V, and the other 3 V ÷ 220 Ω = 13.6 mA. The least that is safe is 3 V ÷ 20 mA = 150 Ω. 1,000 Ω is safe too, only dimmer. With only 10 Ω, up to 300 mA flows and the LED burns out. It also has to be the right way round, with its long leg on the + side.",
    },
    {
      id: "motor",
      name: "Motor power",
      question: "Where should you connect the motor?",
      given: "Both boards have places for its two wires. Which one can run it?",
      care: "Switch off before you move a wire, as the lab does.",
      answer:
        "To the motor driver. A motor needs far more current than a microcontroller's pin can give: up to 1,500 mA (1.5 A) to start turning, and a pin is rated for 40 mA at most. The pin only sends a signal, and the driver answers it by passing the battery's current to the motor. For the driver to read that signal, the two boards must share a ground.",
    },
    {
      id: "straight",
      name: "Motor direction",
      question: "Will this robot drive straight?",
      given: "Its two motors were wired the same way round.",
      care: "Lift the wheels off the table before you switch on.",
      answer:
        "No, it spins on the spot. Both motors are wired the same, but they face opposite ways, so one wheel rolls forward and the other rolls back. Swap the two wires of one motor and it drives straight. The program can make the same swap.",
    },
    {
      id: "steer",
      name: "Steering",
      question: "Which wheel should slow down?",
      given: "Each square shows how much of the black line one sensor sees.",
      answer:
        "The one on the same side as the line. A robot turns towards its slower wheel, so when the line is on its left, the left wheel slows down. The program looks at the sensors 100 times a second and does this each time.",
    },
    {
      id: "follow",
      name: "Sensor position",
      question: "How far ahead should the sensors be?",
      given:
        "The IR sensors can sit 4 to 15 cm ahead of the wheels. A good lap stays within 3 cm of the line.",
      care: "Take the cells out when you finish.",
      answer:
        "With this robot at this speed, about 8 cm. At 4 cm the sensors see each bend too late and the robot swings off. At 12 cm and more it gets round, but cuts the corners. Driving slower helps too: at 45% power instead of 65%, even 4 cm gets round.",
    },
  ] satisfies LabStep[] as LabStep[],
};

export const recap = {
  title: "Your robot follows the line",
  /** Each fits one line on a phone. */
  learned: [
    "A resistor limits an LED's current.",
    "A pin is too weak to run a motor.",
    "Signals need a shared ground.",
    "Swap a motor's wires to reverse it.",
    "It turns towards its slower wheel.",
    "Sensors too close see late; too far cut corners.",
  ],
};
