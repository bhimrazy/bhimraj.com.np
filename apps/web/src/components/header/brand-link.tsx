"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { BrandMark, Wordmark } from "@/components/brand-mark";
import { CROWDED } from "./nav-links";

const BELOW_LG = "(width < 64rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(BELOW_LG);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Reads the URL, so render it inside a <Suspense> with <BrandLink /> as the fallback. */
export function ActiveBrandLink() {
  const onHome = usePathname() === "/";
  const belowLg = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(BELOW_LG).matches,
    () => false,
  );
  // With the Home icon hidden, the logo is the only home link, so it
  // tells screen readers when they are already there.
  return <BrandLink current={CROWDED && belowLg && onHome} />;
}

export function BrandLink({ current = false }: { current?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Bhimraj Yadav, home"
      aria-current={current ? "page" : undefined}
      className="group flex h-11 items-center gap-2.5 rounded-md font-display text-base font-semibold text-site-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-accent"
    >
      <BrandMark
        size={28}
        sunClassName="transition-transform duration-300 [transform-box:fill-box] group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
      />
      <Wordmark />
    </Link>
  );
}
