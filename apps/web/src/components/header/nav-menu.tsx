"use client";

import Link from "next/link";
import type { ReactElement, ReactNode, Ref } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type NavMenuProps = {
  links: { label: string; href: string }[];
  activeHref: string | null;
  /** The trigger element, without children. */
  trigger: ReactElement;
  /** The trigger's contents. */
  children: ReactNode;
  side?: "top" | "bottom";
  sideOffset?: number;
  defaultOpen?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
};

/**
 * A dropdown of nav links, the active one in accent. Loaded on demand by
 * LazyNavMenu; import that instead.
 */
export function NavMenu({
  links,
  activeHref,
  trigger,
  children,
  side,
  sideOffset,
  defaultOpen,
  triggerRef,
}: NavMenuProps) {
  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger ref={triggerRef} render={trigger}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={side}
        align="end"
        sideOffset={sideOffset}
        className="w-48 rounded-xl border-site-border bg-site-card p-1.5 text-site-text shadow-2xl shadow-black/10 dark:border-white/8 dark:bg-site-card dark:text-site-text dark:shadow-black/40"
      >
        {links.map((link) => (
          <DropdownMenuItem
            key={link.href}
            className="rounded-lg px-3 py-3 text-sm focus:bg-site-bg-secondary focus:text-site-text dark:focus:bg-site-bg-secondary dark:focus:text-site-text"
            render={
              <Link
                href={link.href}
                aria-current={link.href === activeHref ? "page" : undefined}
                className={cn(
                  "cursor-pointer font-medium text-site-text-secondary hover:bg-site-bg-secondary hover:text-site-text focus-visible:outline-2 focus-visible:outline-site-accent focus-visible:-outline-offset-2",
                  link.href === activeHref &&
                    "text-site-accent-text hover:text-site-accent-text focus:text-site-accent-text dark:focus:text-site-accent-text",
                )}
              />
            }
          >
            {link.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
