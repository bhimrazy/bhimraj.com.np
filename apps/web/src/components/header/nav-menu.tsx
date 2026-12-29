"use client";

import Link from "next/link";
import { Fragment, type ReactElement, type ReactNode, type Ref } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { NavLink } from "./nav-links";

export type NavMenuProps = {
  links: NavLink[];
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
        className="w-48 rounded-xl p-1.5 shadow-2xl shadow-black/10 dark:border-white/8 dark:shadow-black/40"
      >
        {links.map(({ items = [], ...link }) => (
          <Fragment key={link.href}>
            <NavMenuItem {...link} active={link.href === activeHref} />
            {items.map((item) => (
              <NavMenuItem key={item.href} {...item} className="pl-6 text-sm" />
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavMenuItem({
  label,
  href,
  active = false,
  className,
}: {
  label: string;
  href: string;
  active?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenuItem
      className={cn("rounded-lg px-3 py-3", className)}
      render={
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "cursor-pointer font-medium text-site-text-secondary hover:bg-site-bg-secondary hover:text-site-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-accent",
            active &&
              "text-site-accent-text hover:text-site-accent-text focus:text-site-accent-text",
          )}
        />
      }
    >
      {label}
    </DropdownMenuItem>
  );
}
