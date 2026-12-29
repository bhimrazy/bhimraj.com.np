export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface TocGroup {
  /** The h2 that owns the group; null for h3s that come before any h2. */
  heading: TocItem | null;
  children: TocItem[];
  /** Whether the h3s show right now. */
  open: boolean;
}

/**
 * Collapsing only pays off once the h3 list is a wall; with a handful,
 * showing everything is easier to scan than a list that moves.
 */
export const COLLAPSE_AFTER = 8;

function groupItems(items: TocItem[]) {
  const groups: { heading: TocItem | null; children: TocItem[] }[] = [];
  for (const item of items) {
    if (item.level === 3) {
      const last = groups.at(-1);
      if (last) last.children.push(item);
      else groups.push({ heading: null, children: [item] });
    } else {
      groups.push({ heading: item, children: [] });
    }
  }
  return groups;
}

/**
 * Groups h3s under their h2. Only the section holding the active heading
 * is open; a short TOC, and h3s with no h2 above them, are always open.
 */
export function tocGroups(
  items: TocItem[],
  activeId: string,
  threshold = COLLAPSE_AFTER,
): TocGroup[] {
  const collapse = items.filter((i) => i.level === 3).length > threshold;
  return groupItems(items).map((g) => ({
    ...g,
    open:
      !collapse ||
      g.heading === null ||
      (activeId !== "" &&
        (g.heading.id === activeId ||
          g.children.some((c) => c.id === activeId))),
  }));
}

/** Top-level entries. Called sections, since a post's own chapters may differ. */
export const sectionCount = (items: TocItem[]) =>
  items.filter((i) => i.level === 2).length;

/** A project page lists its contents only when long; most have two or three sections. */
const PROJECT_TOC_FROM = 5;

export const projectHasToc = (items: TocItem[]) =>
  sectionCount(items) >= PROJECT_TOC_FROM;

/** The h2 the active heading sits in, or null before the first heading. */
export function currentChapter(
  items: TocItem[],
  activeId: string,
): TocItem | null {
  return (
    tocGroups(items, activeId, 0).find(
      (g) =>
        g.heading &&
        (g.heading.id === activeId ||
          g.children.some((c) => c.id === activeId)),
    )?.heading ?? null
  );
}
