import { courseHref, liveCourses } from "@/components/learn/catalog";
import { type Course, courses } from "@/components/learn/courses";
import { labs } from "@/components/learn/labs";

export type NavLink = {
  label: string;
  href: string;
  /** The path prefix the item owns, when it isn't `href`. */
  section?: string;
  /** Pages under it that the menus link to directly. */
  items?: { label: string; note: string; href: string }[];
};

const BASE_LINKS: NavLink[] = [
  { label: "Open Source", href: "/oss" },
  { label: "Blog", href: "/blog" },
  { label: "Research", href: "/research" },
  { label: "Projects", href: "/projects" },
  { label: "Resources", href: "/resources" },
];

/**
 * "Learn" appears once a course or lab is live; until then /learn is a 404.
 * With one live it goes straight there, since /learn would be one card.
 */
export function navLinks(
  all: Pick<Course, "status" | "slug" | "menu">[],
): NavLink[] {
  const live = liveCourses(all);
  if (live.length === 0) return BASE_LINKS;
  const items = live.map((c) => ({ ...c.menu, href: courseHref(c) }));
  return [
    ...BASE_LINKS,
    items.length === 1
      ? { label: "Learn", href: items[0].href, section: "/learn" }
      : { label: "Learn", href: "/learn", items },
  ];
}

export const NAV_LINKS = navLinks([...courses, ...labs]);

/** Header menus lead with Home; the footer lists it on its own. */
export const MENU_LINKS: NavLink[] = [
  { label: "Home", href: "/" },
  ...NAV_LINKS,
];

/**
 * Home plus five links fit at 768px. A sixth ("Learn", once a course is live)
 * would reach the logo, so below lg the island drops its Home icon and the
 * logo is the only link home.
 */
export const CROWDED = MENU_LINKS.length > 6;

/** Tabs of the installed-app bottom bar; every other menu link goes under "More". */
const TAB_HREFS = new Set(["/", "/blog", "/projects", "/resources"]);

export const TAB_LINKS = MENU_LINKS.filter(({ href }) => TAB_HREFS.has(href));
export const MORE_LINKS = MENU_LINKS.filter(({ href }) => !TAB_HREFS.has(href));

/** The nav entry owning the current URL, or null when none matches. */
export function activeNavHref(pathname: string): string | null {
  if (pathname === "/") return "/";
  return (
    NAV_LINKS.find(
      ({ href, section = href }) =>
        pathname === section || pathname.startsWith(`${section}/`),
    )?.href ?? null
  );
}
