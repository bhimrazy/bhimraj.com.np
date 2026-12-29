"use client";

import { ChevronDownIcon } from "@radix-ui/react-icons";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { currentChapter, sectionCount, type TocItem } from "@/lib/toc";
import { cn } from "@/lib/utils";
import { useActiveHeading } from "./toc";
import { focusHeading } from "./toc-focus";
import TocList from "./toc-list";

// The popover code is only for readers who scroll past the card.
const TocMenu = dynamic(() => import("./toc-menu"), { ssr: false });

/**
 * Table of contents for screens without the side rail: a collapsible card
 * under the cover (native <details>, so it works without JavaScript), and,
 * once that card scrolls away, a small "Contents" button at the bottom left
 * that opens the same list in a popover. Bottom right belongs to the
 * feedback widget.
 */
export default function MobileToc({
  items,
  className,
}: {
  items: TocItem[];
  className?: string;
}) {
  const [ids] = useState(() => items.map((item) => item.id));
  const activeId = useActiveHeading(ids);
  const card = useRef<HTMLDetailsElement>(null);
  const [cardGone, setCardGone] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const el = card.current;
    if (!el) return;
    // The root reaches far below the screen, so the card only counts as gone
    // once it is above the top. That way a jump straight past it (a deep link)
    // still crosses an edge and fires.
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Beside the side rail the card is display: none, not scrolled away.
        const gone = !entry.isIntersecting && el.getClientRects().length > 0;
        setCardGone(gone);
        // The button unmounts with the menu's state; don't reopen it later.
        if (!gone) setMenuOpen(false);
      },
      { rootMargin: "0px 0px 100000px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (items.length === 0) return null;

  const sections = sectionCount(items);
  const chapter = currentChapter(items, activeId);

  return (
    <>
      <details
        ref={card}
        className={cn(
          "group mb-10 rounded-xl border border-site-border bg-site-card open:pb-2 dark:border-white/6",
          className,
        )}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent [&::-webkit-details-marker]:hidden">
          <span className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xs font-medium tracking-[1.5px] text-site-text uppercase">
              On this page
            </span>
            <span className="font-mono text-2xs text-site-text-tertiary">
              {sections} {sections === 1 ? "section" : "sections"}
            </span>
          </span>
          <ChevronDownIcon className="size-4 text-site-text-tertiary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <nav aria-label="Table of contents" className="px-4 pb-2">
          <div className="border-t border-site-border pt-2">
            <TocList
              items={items}
              activeId={activeId}
              variant="menu"
              onNavigate={(id) => {
                card.current?.removeAttribute("open");
                focusHeading(id);
              }}
            />
          </div>
        </nav>
      </details>

      {cardGone && (
        <TocMenu
          items={items}
          activeId={activeId}
          label={chapter?.text}
          open={menuOpen}
          onOpenChange={setMenuOpen}
        />
      )}
    </>
  );
}
