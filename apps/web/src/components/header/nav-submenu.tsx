"use client";

import { ChevronDownIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import type { NavLink } from "./nav-links";

/** Long enough to pass over the item, or to slip off the panel's corner. */
const DELAY = 120;

/**
 * A nav link with pages under it. The link itself still goes to its own page;
 * a mouse opens the panel by hovering, a finger or the keyboard by its button.
 */
export function NavSubmenu({
  link,
  children,
}: {
  link: NavLink & Required<Pick<NavLink, "items">>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const soon = (to: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(to), DELAY);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- hovering is a shortcut; the button does the same.
    <div
      className="relative flex items-center"
      onPointerEnter={(e) => e.pointerType === "mouse" && soon(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && soon(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        close();
        button.current?.focus();
      }}
    >
      {children}
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        aria-label={`What's in ${link.label}`}
        onClick={() => {
          clearTimeout(timer.current);
          setOpen(!open);
        }}
        className={cn(
          "relative mr-1 -ml-2.5 flex size-6 cursor-pointer items-center justify-center rounded-full text-site-text-secondary hover:text-site-text lg:-ml-3",
          focusRing,
        )}
      >
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-3.5 transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {/* The padding keeps the pointer inside on its way down. */}
      <div
        id={panel}
        hidden={!open}
        className="absolute top-full right-0 pt-3 motion-safe:duration-150 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1"
      >
        <ul className="w-64 rounded-2xl border border-site-border bg-site-card p-1.5 shadow-2xl shadow-black/10 dark:border-white/8 dark:shadow-black/40">
          {link.items.map(({ label, note, href }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={close}
                className={cn(
                  "block rounded-xl px-3 py-2.5 transition-colors hover:bg-site-bg-secondary",
                  focusRing,
                  "focus-visible:-outline-offset-2",
                )}
              >
                <span className="block text-sm font-medium text-site-text">
                  {label}
                </span>
                <span className="block text-xs leading-relaxed text-site-text-secondary">
                  {note}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
