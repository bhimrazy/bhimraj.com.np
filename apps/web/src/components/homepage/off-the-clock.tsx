import { surface } from "@/components/surface";
import { cn } from "@/lib/utils";
import { OFF_THE_CLOCK } from "./data";

/** Layered ridgelines with a low sun: the hills around the Kathmandu valley. */
function Ridges() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 200"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full"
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

/** The one personal card: what I do when I'm not working. */
export function OffTheClock() {
  return (
    <div
      className={cn(
        surface,
        "p-6 pb-40 sm:max-lg:col-start-2 sm:max-lg:row-span-2 sm:max-lg:row-start-1",
      )}
    >
      <Ridges />
      <h3 className="relative font-mono text-[12px] font-medium tracking-[1.2px] text-site-text-tertiary uppercase">
        Off the clock
      </h3>
      <p className="relative mt-4 font-display text-lg leading-snug text-pretty text-site-text">
        {OFF_THE_CLOCK}
      </p>
    </div>
  );
}
