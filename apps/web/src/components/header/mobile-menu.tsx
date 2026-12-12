"use client";

import { HamburgerMenuIcon } from "@radix-ui/react-icons";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LazyNavMenu } from "./lazy-nav-menu";
import { activeNavHref, MENU_LINKS } from "./nav-links";

/**
 * Reads the URL, so it only resolves at request time — render it inside a
 * <Suspense> boundary with <MobileMenu /> as the prerendered fallback.
 */
export function ActiveMobileMenu() {
  const pathname = usePathname();
  return <MobileMenu activeHref={activeNavHref(pathname)} />;
}

/** Small-screen nav dropdown. Prerenderable: the active link is a prop. */
export function MobileMenu({
  activeHref = null,
}: {
  activeHref?: string | null;
}) {
  return (
    <LazyNavMenu
      links={MENU_LINKS}
      activeHref={activeHref}
      sideOffset={8}
      trigger={
        // The tab bar replaces it in the installed app.
        <Button
          variant="ghost"
          size="icon"
          className="installed:hidden size-11 md:hidden"
          aria-label="Open menu"
        />
      }
    >
      <HamburgerMenuIcon className="h-5 w-5" />
    </LazyNavMenu>
  );
}
