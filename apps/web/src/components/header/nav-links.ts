import { liveCourses } from "@/components/learn/catalog";
import { courses } from "@/components/learn/courses";

type NavLink = { label: string; href: string };

const BASE_LINKS: NavLink[] = [
  { label: "Open Source", href: "/oss" },
  { label: "Blog", href: "/blog" },
  { label: "Research", href: "/research" },
  { label: "Projects", href: "/projects" },
  { label: "Resources", href: "/resources" },
];

/** "Learn" appears once a course is live; until then /learn is a 404. */
export function navLinks(all: Parameters<typeof liveCourses>[0]): NavLink[] {
  return liveCourses(all).length > 0
    ? [...BASE_LINKS, { label: "Learn", href: "/learn" }]
    : BASE_LINKS;
}

export const NAV_LINKS = navLinks(courses);

/** Header menus lead with Home; the footer lists it on its own. */
export const MENU_LINKS = [{ label: "Home", href: "/" }, ...NAV_LINKS];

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
      ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
    )?.href ?? null
  );
}
