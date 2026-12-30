import { GlobeIcon, PaperPlaneIcon } from "@radix-ui/react-icons";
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
      className="size-full sm:mask-l-from-50%"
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

function DumbbellIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 15 15"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
    >
      <path d="M4 7.5h7M4 4v7M1.5 6v3M11 4v7M13.5 6v3" />
    </svg>
  );
}

function MusicIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 15 15"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
    >
      <path d="M5.5 11.5V3.5l7-1.5v8" />
      <circle cx="4" cy="11.5" r="1.5" />
      <circle cx="11" cy="10" r="1.5" />
    </svg>
  );
}

/**
 * One icon per thing in OFF_THE_CLOCK. Placed from the right edge, like the
 * sun, so they clear it at every width. Uneven timings keep them out of step.
 */
const FLOATING = [
  {
    Icon: PaperPlaneIcon,
    className: "top-[38%] right-[285px] sm:top-[7%] sm:right-[290px]",
  },
  {
    Icon: GlobeIcon,
    className:
      "top-[4%] right-7 [animation-delay:-5s] [animation-duration:17s] sm:top-[13%] sm:right-16",
  },
  {
    Icon: DumbbellIcon,
    className:
      "top-[52%] right-[185px] [animation-delay:-9s] [animation-duration:19s] sm:top-[52%] sm:right-[230px]",
  },
  {
    Icon: MusicIcon,
    className:
      "top-[58%] right-20 [animation-delay:-3s] [animation-duration:15s] sm:top-[60%] sm:right-24",
  },
] as const;

/** The hills with a few icons drifting over them. Decorative. */
function Scene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-0 bottom-0 h-44 w-full sm:h-full sm:w-3/5"
    >
      <Ridges />
      {FLOATING.map(({ Icon, className }) => (
        <span
          key={className}
          className={cn(
            "absolute grid size-9 animate-drift place-items-center rounded-full border border-site-border bg-site-card text-site-accent shadow-sm motion-reduce:animate-none sm:size-10 dark:border-white/15 [&_svg]:size-4.5",
            className,
          )}
        >
          <Icon />
        </span>
      ))}
    </div>
  );
}

/** The person behind the work: life away from it, and the way to /about. */
export default function BeyondSection() {
  return (
    <section id="beyond" className="scroll-mt-2 py-20 sm:py-24">
      <Container className="px-4 sm:px-8">
        <div className={cn(surface, "p-7 pb-44 sm:p-10 lg:p-12")}>
          <Scene />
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
