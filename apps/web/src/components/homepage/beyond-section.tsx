import { Container } from "@/components/container";
import { ArrowLink, SectionHeading } from "@/components/section-heading";
import { surface } from "@/components/surface";
import { cn } from "@/lib/utils";
import { OFF_THE_CLOCK } from "./data";

/** Layered ridgelines with a low sun: the hills around the Kathmandu valley. */
function Ridges() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 200"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute right-0 bottom-0 h-44 w-full sm:h-full sm:w-3/5 sm:mask-l-from-50%"
    >
      <circle cx="455" cy="50" r="20" className="fill-site-accent/25" />
      <circle cx="455" cy="50" r="40" className="fill-site-accent/6" />
      <path
        d="M0 128 L55 104 L100 116 L165 66 L210 94 L262 50 L304 82 L352 38 L398 78 L446 58 L500 92 L552 72 L600 96 V200 H0 Z"
        className="fill-site-border-hover/45 dark:fill-white/5"
      />
      <path
        d="M262 50 L276 60 L268 61 L262 56 L255 62 L249 58 Z M352 38 L366 50 L358 50 L352 45 L345 51 L339 47 Z"
        className="fill-site-text-tertiary/40"
      />
      <path
        d="M0 156 L70 128 L136 148 L208 112 L276 142 L338 118 L414 148 L486 122 L600 142 V200 H0 Z"
        className="fill-site-border/80 dark:fill-white/4"
      />
    </svg>
  );
}

/** The person behind the work: life away from it, and the way to /about. */
export default function BeyondSection() {
  return (
    <section id="beyond" className="scroll-mt-2 py-20 sm:py-24">
      <Container className="px-4 sm:px-8">
        <div className={cn(surface, "p-7 pb-44 sm:p-10 lg:p-12")}>
          <Ridges />
          <div className="relative sm:max-w-sm lg:max-w-lg">
            <SectionHeading
              index="05"
              eyebrow="About"
              title="A little more about me"
              description={OFF_THE_CLOCK}
              className="mb-0 sm:mb-0"
            />
            <ArrowLink href="/about" className="mt-6">
              More about me
            </ArrowLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
