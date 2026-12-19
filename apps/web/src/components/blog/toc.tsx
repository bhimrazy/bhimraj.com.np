"use client";

import { ArrowUpIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import type { TocItem } from "@/lib/toc";
import TocList from "./toc-list";

/** Offset below the fixed header at which a heading counts as "current". */
const ACTIVE_OFFSET = 140;

export function useActiveHeading(ids: string[]) {
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (ids.length === 0) return;
    const headings = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    let frame = 0;
    const update = () => {
      frame = 0;
      let current = "";
      for (const el of headings) {
        if (el.getBoundingClientRect().top - ACTIVE_OFFSET > 0) break;
        current = el.id;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);

  return activeId;
}

export default function Toc({ items }: { items: TocItem[] }) {
  const [ids] = useState(() => items.map((item) => item.id));
  const activeId = useActiveHeading(ids);
  const scroller = useRef<HTMLDivElement>(null);

  // Keep the current entry visible inside the rail without moving the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the current entry changes; it reads the DOM, not activeId.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const reveal = () => {
      const link = box.querySelector<HTMLElement>("[aria-current]");
      if (!link) return;
      // The box is `relative`, so offsetTop is already measured from it.
      const top = link.offsetTop;
      if (top < box.scrollTop) box.scrollTop = top - 8;
      else if (top + link.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTop = top + link.offsetHeight - box.clientHeight + 8;
    };
    // A group opening or closing above the entry moves it once the
    // transition ends, so measure again then.
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === "grid-template-rows") reveal();
    };
    reveal();
    box.addEventListener("transitionend", onTransitionEnd);
    return () => box.removeEventListener("transitionend", onTransitionEnd);
  }, [activeId]);

  if (items.length === 0) return null;

  return (
    <nav aria-label="Table of contents">
      <p className="mb-4 font-mono text-2xs font-medium tracking-[1.5px] text-site-text-tertiary uppercase">
        On this page
      </p>
      <div
        ref={scroller}
        className="relative max-h-[calc(100dvh-14rem)] [scrollbar-width:thin] overflow-y-auto overscroll-contain border-l border-site-border"
      >
        <TocList items={items} activeId={activeId} variant="rail" />
      </div>
      <a
        href="#top"
        className="mt-6 inline-flex items-center gap-1.5 rounded-sm font-mono text-2xs tracking-[1.5px] text-site-text-secondary uppercase transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
      >
        <ArrowUpIcon className="size-3" />
        Back to top
      </a>
    </nav>
  );
}
