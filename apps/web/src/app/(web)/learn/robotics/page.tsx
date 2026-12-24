import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/container";
import { kicker } from "@/components/learn/chrome";
import { LabLauncher } from "@/components/learn/lab-launcher";
import { DraftNote } from "@/components/learn/lesson-parts";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { ResistorLesson } from "@/components/learn/resistor-lesson";
import { lab } from "@/components/learn/robotics";
import { focusRing, surface } from "@/components/surface";
import { keepUnits } from "@/lib/lab/units";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: lab.title,
    description: lab.promise,
    path: lab.path,
    noindex: lab.status === "draft",
  });
}

const PARTS = [
  [
    "Two gear motors and wheels",
    "The yellow 1:48 kind, sold as TT or BO motors, with 65 mm wheels.",
  ],
  ["A motor driver", "An L298N board. It runs both motors."],
  ["A microcontroller board", "A 5 V Arduino Nano, or a copy of one."],
  ["IR sensors", "Five infrared line sensors on one bar, with analog outputs."],
  [
    "Power",
    "Six rechargeable AA cells (7.2 V) in a holder. Or two protected 18650 lithium cells, as in the lab, with their own charger and a holder that takes protected cells, which are a little longer. And a power switch.",
  ],
  [
    "Something to bolt it to",
    "A plate about 21 × 10 cm, a ball caster, and spacers.",
  ],
  [
    "For the LED lesson",
    "A small breadboard, a red 5 mm LED, a 220 Ω resistor and jumper wires.",
  ],
  ["To check your work", "A multimeter, for the battery's voltage."],
] as const;

export default function RoboticsPage() {
  return (
    <CourseProgressProvider course={lab.id}>
      {/* The feedback launcher would cover the lab's buttons on phones. */}
      <main data-no-chat-launcher className="pb-24">
        <Container className="px-5 pt-28 sm:px-8 sm:pt-32 short:pt-20">
          {/* Side by side on a phone on its side, or the button is off screen. */}
          <div
            className={cn(
              columns,
              "gap-y-8 lg:items-center short:grid-cols-2 short:gap-x-8",
            )}
          >
            <header>
              {lab.status === "draft" && <DraftNote className="mb-6" />}
              <p className={cn(kicker, "text-site-accent-text")}>
                Virtual lab · Robotics
              </p>
              <h1 className="mt-3 font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl short:text-4xl">
                {lab.title}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
                {lab.promise}
              </p>
            </header>
            <LabLauncher />
          </div>

          <div className="mt-20 space-y-16 lg:mt-28 lg:space-y-24">
            <Section
              id="lessons"
              title="Lessons"
              lead="Try each one in the lab first. The answers are here if you want to check, or if the lab won't open."
            >
              <ol className="divide-y divide-site-border border-y border-site-border dark:divide-white/8 dark:border-white/8">
                {lab.steps.map((step, i) => (
                  <li key={step.id} className="flex gap-4 py-5">
                    <span className="w-4 shrink-0 pt-0.5 font-mono text-sm text-site-accent-text">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="font-display text-lg leading-snug font-semibold text-site-text">
                          {step.name}
                        </h3>
                        <a
                          href={`#${step.id}`}
                          className={cn(
                            "relative shrink-0 rounded-sm text-sm font-medium text-site-accent-text underline-offset-4 after:absolute after:-inset-3 hover:underline",
                            focusRing,
                          )}
                        >
                          Try it
                          <span className="sr-only">: {step.name}</span>
                        </a>
                      </div>
                      <p className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
                        {step.question}
                      </p>
                      <details className="group mt-1">
                        <summary
                          className={cn(
                            "inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium text-site-text-secondary hover:text-site-text md:pointer-fine:min-h-8 [&::-webkit-details-marker]:hidden",
                            focusRing,
                          )}
                        >
                          <span
                            aria-hidden
                            className="size-1.5 -rotate-45 border-r-[1.5px] border-b-[1.5px] border-current transition-transform group-open:rotate-45 motion-reduce:transition-none"
                          />
                          Answer
                          <span className="sr-only">: {step.name}</span>
                        </summary>
                        <p className="mt-1 leading-relaxed text-pretty text-site-text">
                          {keepUnits(step.answer)}
                        </p>
                      </details>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>

            <Section
              id="resistor"
              title="Resistor colour code"
              lead="The stripes say how many ohms it has. Reading them takes a few minutes to learn."
            >
              <div className={cn(surface, "p-5 sm:p-7")}>
                <ResistorLesson />
              </div>
            </Section>

            <Section
              id="parts"
              title="If you build it for real"
              lead="These are the parts in the lab. It covers the wiring and the steering, not the program you'd load onto the microcontroller."
            >
              <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
                {PARTS.map(([name, what]) => (
                  <div key={name}>
                    <dt className="font-medium text-site-text">{name}</dt>
                    <dd className="mt-0.5 leading-relaxed text-pretty text-site-text-secondary">
                      {what}
                    </dd>
                  </div>
                ))}
              </dl>
              <h3 className="mt-10 font-display text-lg font-semibold text-site-text">
                Before you switch on
              </h3>
              <ul className={list}>
                <li>
                  Never let the battery's two leads touch. Lithium cells can
                  catch fire when shorted or damaged. If you're under 18 or new
                  to them, work with an adult who knows them, or use AA cells.
                </li>
                <li>
                  Check + and − before you switch on. The driver board has no
                  protection against a battery put in backwards.
                </li>
                <li>
                  Switch off, and unplug the USB cable, before you move a wire.
                </li>
                <li>
                  Stay with the cells while they charge, and stop using one that
                  is swollen or dented.
                </li>
                <li>
                  Lift the wheels off the table the first time it gets power.
                </li>
                <li>
                  Recharge when the battery drops to about 7 V. Below that the
                  driver board can't make a steady 5 V: the sensors misread, and
                  the microcontroller may restart when the motors do.
                </li>
                <li>
                  Two lithium cells fresh off the charger give 8.4 V, and the
                  robot is faster. Start with less power in the program.
                </li>
              </ul>
            </Section>

            <Section id="model" title="How true is it?">
              <div className="space-y-3 leading-relaxed text-pretty text-site-text-secondary">
                <p>
                  The currents and the robot's movement are worked out as you
                  go. Your wiring decides what happens, not a script. The
                  motor's speed, pull and current, and what the driver board
                  loses, are published figures.
                </p>
                <p>
                  The rest I estimated: the robot's weight, how heavy the
                  motors' insides are, their friction, and how far the battery
                  sags. Motors that don't quite match, slippery paper and
                  changing light are left out.
                </p>
                <p>
                  I haven't checked the laps against a real robot yet, and the
                  best place for the sensors could be a few centimetres off.
                  Trust the pattern more than the centimetres: too close loses
                  the line, too far cuts the corners.
                </p>
              </div>
            </Section>
          </div>
        </Container>
      </main>
    </CourseProgressProvider>
  );
}

const columns = "grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-x-16";
const list =
  "mt-3 list-disc space-y-2 pl-5 leading-relaxed text-pretty text-site-text-secondary marker:text-site-text-tertiary";

function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn(columns, "gap-y-6")}>
      <div>
        <h2
          id={id}
          tabIndex={-1}
          className="scroll-mt-28 font-display text-2xl font-semibold tracking-tight text-site-text outline-none"
        >
          {title}
        </h2>
        {lead && (
          <p className="mt-2 leading-relaxed text-pretty text-site-text-secondary">
            {lead}
          </p>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
