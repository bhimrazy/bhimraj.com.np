"use client";

import { Popover } from "@base-ui/react/popover";
import { ListBulletIcon } from "@radix-ui/react-icons";
import { useRef } from "react";
import type { TocItem } from "@/lib/toc";
import { cn } from "@/lib/utils";
import { focusHeading } from "./toc-focus";
import TocList from "./toc-list";

/** The floating "Contents" button, named after the current chapter. */
export default function TocMenu({
  items,
  activeId,
  label,
  open,
  onOpenChange,
}: {
  items: TocItem[];
  activeId: string;
  label?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const picked = useRef(false);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) picked.current = false;
        onOpenChange(next);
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
          {label ? (
            <>
              <span className="sr-only">Contents: </span>
              {label}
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
                onOpenChange(false);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
