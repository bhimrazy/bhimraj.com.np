"use client";

import { HomeIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { activeNavHref, CROWDED, MENU_LINKS } from "./nav-links";
import { NavSubmenu } from "./nav-submenu";

/**
 * Reads the URL, so it only resolves at request time — render it inside a
 * <Suspense> boundary with <NavIsland /> as the prerendered fallback.
 */
export function ActiveNavIsland() {
  const pathname = usePathname();
  return <NavIsland activeHref={activeNavHref(pathname)} />;
}

/** The floating glass nav island. Prerenderable: the active tab is a prop. */
export function NavIsland({
  activeHref = null,
}: {
  activeHref?: string | null;
}) {
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
    animate: false,
  });

  const moveIndicator = useCallback((href: string | null, animate = true) => {
    const el = href ? itemRefs.current[href] : null;
    // A hidden item (the crowded Home icon) has no width to point at.
    if (el?.offsetWidth) {
      setIndicator({
        left: el.offsetLeft,
        width: el.offsetWidth,
        visible: true,
        animate,
      });
    } else {
      setIndicator((prev) => ({ ...prev, visible: false, animate }));
    }
  }, []);

  // Settle the indicator on the active tab on mount, route change, and resize.
  useEffect(() => {
    moveIndicator(activeHref, false);
    const onResize = () => moveIndicator(activeHref, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeHref, moveIndicator]);

  return (
    <ul
      onMouseLeave={() => moveIndicator(activeHref)}
      className="absolute left-1/2 hidden w-max -translate-x-1/2 items-center rounded-full border border-site-border p-1 backdrop-blur-md md:flex lg:gap-1"
      style={{
        background: "color-mix(in srgb, var(--site-card-bg) 70%, transparent)",
        boxShadow: "0 8px 30px rgba(0,0,0,0.12)",
      }}
    >
      {/* Sliding indicator (the "bubble") */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-site-accent-subtle ease-out",
          indicator.animate && "transition-all duration-300",
        )}
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: indicator.width,
          opacity: indicator.visible ? 1 : 0,
          boxShadow: "inset 0 0 0 1px var(--site-accent-subtle)",
        }}
      />

      {MENU_LINKS.map(({ items, ...link }) => {
        const anchor = (
          <Link
            href={link.href}
            aria-current={link.href === activeHref ? "page" : undefined}
            aria-label={link.href === "/" ? link.label : undefined}
            className={cn(
              "relative block rounded-full py-1.5 font-body text-sm font-medium transition-colors duration-200",
              // Home is an icon, so the pill keeps its width. Tighter below lg
              // so the one-line island clears the logo at 768px.
              link.href === "/"
                ? "px-2.5 lg:px-3"
                : CROWDED
                  ? "px-2.5 lg:px-4"
                  : "px-3 lg:px-4",
              link.href === activeHref
                ? "text-site-text"
                : "text-site-text-secondary hover:text-site-text",
            )}
          >
            {link.href === "/" ? (
              <HomeIcon aria-hidden className="my-0.5 size-4" />
            ) : (
              link.label
            )}
          </Link>
        );
        return (
          <li
            key={link.href}
            ref={(el) => {
              itemRefs.current[link.href] = el;
            }}
            onMouseEnter={() => moveIndicator(link.href)}
            className={cn(CROWDED && link.href === "/" && "max-lg:hidden")}
          >
            {items ? (
              <NavSubmenu link={{ ...link, items }}>{anchor}</NavSubmenu>
            ) : (
              anchor
            )}
          </li>
        );
      })}
    </ul>
  );
}
