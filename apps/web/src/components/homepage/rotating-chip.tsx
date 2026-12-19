"use client";

import { useEffect, useState } from "react";
import { inTurn } from "@/lib/hero-chips";
import type { NowItem } from "./data";
import { HeroChip } from "./hero-chip";

const VISITS_KEY = "hero_chip_visits";

/**
 * Shows the next item on each visit. The server renders the first one, so a
 * first visit never changes; later visits swap after hydration with a fade.
 */
export function RotatingChip({
  items,
}: {
  items: readonly Required<NowItem>[];
}) {
  const [visit, setVisit] = useState(0);

  useEffect(() => {
    try {
      const seen = Number(localStorage.getItem(VISITS_KEY)) || 0;
      localStorage.setItem(VISITS_KEY, String(seen + 1));
      setVisit(seen);
    } catch {
      // Storage blocked: keep the first item.
    }
  }, []);

  const item = inTurn(items, visit);
  return (
    <HeroChip
      key={item.href}
      item={item}
      className="transition-[opacity,border-color] duration-500 motion-reduce:transition-none starting:opacity-0"
    />
  );
}
