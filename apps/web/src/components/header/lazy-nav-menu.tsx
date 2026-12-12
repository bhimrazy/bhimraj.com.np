"use client";

import {
  type ComponentType,
  cloneElement,
  type PointerEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { NavMenuProps } from "./nav-menu";

type NavMenuComponent = ComponentType<NavMenuProps>;

// The menu code (Base UI Menu plus Floating UI) is the biggest part of the
// header's JS, and on wide screens nobody sees the menu. So every page
// ships a plain button, and the menu module loads when it is likely needed.
let menuModule: Promise<NavMenuComponent> | undefined;
const loadNavMenu = () => {
  menuModule ??= import("./nav-menu").then(
    (m) => m.NavMenu,
    (error) => {
      // Forget the failure so the next hover, focus or press retries.
      menuModule = undefined;
      throw error;
    },
  );
  return menuModule;
};

type Props = Omit<NavMenuProps, "defaultOpen" | "triggerRef">;

/**
 * NavMenu behind a placeholder trigger with the same markup. The menu loads
 * when the browser is idle (only if the trigger is visible) or on hover,
 * focus or press, and then replaces the placeholder. The placeholder's
 * onClick, onFocus, onPointerDown and onPointerEnter replace any on `trigger`.
 */
export function LazyNavMenu({ trigger, children, ...props }: Props) {
  const [Menu, setMenu] = useState<NavMenuComponent | null>(null);
  // Set when the placeholder is pressed before the module arrives.
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const placeholder = useRef<HTMLElement>(null);
  const hadFocus = useRef(false);

  const load = useCallback(() => {
    loadNavMenu().then(
      (component) => {
        hadFocus.current = document.activeElement === placeholder.current;
        setMenu(() => component);
      },
      // On failure the placeholder stays, and the next try loads again.
      () => {},
    );
  }, []);

  // display: none (wide screens, or the tab bar in a browser) has no rects.
  useEffect(() => {
    if (!placeholder.current?.getClientRects().length) return;
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(load);
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(load, 500);
    return () => clearTimeout(id);
  }, [load]);

  if (Menu) {
    return (
      <Menu
        {...props}
        trigger={trigger}
        defaultOpen={openOnLoad}
        // Swapping elements drops focus, so hand it to the real trigger.
        triggerRef={(el) => {
          if (el && hadFocus.current) el.focus();
          hadFocus.current = false;
        }}
      >
        {children}
      </Menu>
    );
  }

  const open = () => {
    setOpenOnLoad(true);
    load();
  };
  return cloneElement(
    trigger as ReactElement<Record<string, unknown>>,
    {
      ref: placeholder,
      "aria-haspopup": "menu",
      "aria-expanded": false,
      onPointerEnter: load,
      onFocus: load,
      // Base UI opens on mousedown. A mouse fires it right away, on this
      // placeholder; a touch fires it after lift-off, on whichever trigger
      // is there by then, so for touch only the click counts.
      onPointerDown: (event: PointerEvent) =>
        event.pointerType === "touch" ? load() : open(),
      onClick: open,
    },
    children,
  );
}
