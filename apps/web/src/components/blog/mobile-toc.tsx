"use client";

import { Popover } from "@base-ui/react/popover";
import { ChevronDownIcon, ListBulletIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { currentChapter, sectionCount, type TocItem } from "@/lib/toc";
import { cn } from "@/lib/utils";
import { useActiveHeading } from "./toc";
import TocList from "./toc-list";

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
  const picked = useRef(false);

  useEffect(() => {
    const el = card.current;
    if (!el) return;
    // The root reaches far below the screen, so the card only counts as gone
    // once it is above the top. That way a jump straight past it (a deep link)
    // still crosses an edge and fires.
    const observer = new IntersectionObserver(
      ([entry]) => {
        const gone = !entry.isIntersecting;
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
        <Popover.Root
          open={menuOpen}
          onOpenChange={(open) => {
            if (open) picked.current = false;
            setMenuOpen(open);
          }}
        >
          <Popover.Trigger
            className={cn(
              "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-40 flex min-h-11 max-w-[calc(100vw-6rem)] items-center gap-2 rounded-full border border-site-border bg-site-card py-2.5 pr-4 pl-3.5 text-left shadow-lg shadow-black/10 xl:hidden dark:border-white/10 dark:shadow-black/40",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent installed:bottom-[calc(var(--tab-bar-space)+0.75rem)]",
            )}
          >
            <ListBulletIcon className="size-4 shrink-0 text-site-accent" />
            <span className="truncate text-[13px] font-medium text-site-text">
              {chapter ? (
                <>
                  <span className="sr-only">Contents: </span>
                  {chapter.text}
                </>
              ) : (
                "Contents"
              )}
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              side="top"
              align="start"
              sideOffset={8}
              collisionPadding={16}
              className="isolate z-50"
            >
              <Popover.Popup
                aria-label="Table of contents"
                // After picking an entry, focus stays on its heading.
                finalFocus={() => !picked.current}
                className="max-h-(--available-height) w-[min(calc(100vw-2rem),22rem)] origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl border border-site-border bg-site-card px-4 py-3 text-site-text shadow-xl outline-none data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0 motion-reduce:animate-none dark:border-white/10"
              >
                <TocList
                  items={items}
                  activeId={activeId}
                  variant="menu"
                  onNavigate={(id) => {
                    picked.current = true;
                    focusHeading(id);
                    setMenuOpen(false);
                  }}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </>
  );
}

/** Moves focus to the chosen heading, so Tab carries on from there. */
function focusHeading(id: string) {
  const heading = document.getElementById(id);
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}
