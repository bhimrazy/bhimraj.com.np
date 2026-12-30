"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { NowItem } from "./data";
import { HeroChip, heroChipFrame } from "./hero-chip";

const SECONDS_EACH = 5;

/**
 * One chip whose text slides up to the next item every few seconds. It waits
 * while hovered or focused, and stays on the first item for reduced motion.
 */
export function RotatingChip({
  items,
}: {
  items: readonly Required<NowItem>[];
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const timer = setInterval(
      () => setActive((i) => (i + 1) % items.length),
      SECONDS_EACH * 1000,
    );
    return () => clearInterval(timer);
  }, [paused, items.length]);

  const previous = (active + items.length - 1) % items.length;

  return (
    <div
      // All items share one grid cell, so the chip keeps the widest one's size.
      className={cn(
        heroChipFrame,
        "grid overflow-hidden has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-site-accent",
      )}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {items.map((item, i) => (
        <div
          key={item.href}
          inert={i !== active}
          className={cn(
            "grid transition-[translate,opacity] duration-500 ease-out [grid-area:1/1] motion-reduce:transition-none",
            i !== active && "opacity-0",
            i !== active &&
              (i === previous ? "-translate-y-full" : "translate-y-full"),
          )}
        >
          <HeroChip item={item} framed={false} />
        </div>
      ))}
    </div>
  );
}
