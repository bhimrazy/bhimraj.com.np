"use client";

import { useEffect } from "react";

const DISMISSED = "ref-preview-dismissed";
/** Pointer travel, in px, that counts as moving away after Escape. */
const JITTER = 12;

/** Opens every closed <details> around the element with this id. */
function openFolds(id: string) {
  const target = id ? document.getElementById(id) : null;
  let opened = false;
  for (
    let fold = target?.parentElement?.closest("details");
    fold;
    fold = fold.parentElement?.closest("details")
  ) {
    if (!fold.open) {
      fold.open = true;
      opened = true;
    }
  }
  return opened ? target : null;
}

/**
 * Two small behaviours for the References:
 * - Opens the folds around a link target: the collapsed part of the list,
 *   and "More detail" blocks that hold a cited paragraph. Chromium opens a
 *   closed <details> on fragment navigation; Safari and Firefox don't. A
 *   click on an in-page link is handled too, because following the same
 *   link again after "Show fewer" doesn't change the hash.
 * - Escape hides the hover preview of a marker (WCAG 1.4.13). The preview is
 *   CSS-only, so this sets a class on <html> until the pointer really moves
 *   or focus moves.
 */
export default function ReferenceBehavior() {
  useEffect(() => {
    const root = document.documentElement;
    const hashId = () => decodeURIComponent(window.location.hash.slice(1));
    const onHash = () => openFolds(hashId())?.scrollIntoView();
    // Runs before the browser follows the link, so it scrolls to an open fold.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href^='#']");
      const href = link?.getAttribute("href");
      if (href) openFolds(decodeURIComponent(href.slice(1)));
    };

    let x = 0;
    let y = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") root.classList.add(DISMISSED);
    };
    const onMove = (e: PointerEvent) => {
      const still = Math.hypot(e.clientX - x, e.clientY - y) < JITTER;
      if (still && root.classList.contains(DISMISSED)) return;
      x = e.clientX;
      y = e.clientY;
      root.classList.remove(DISMISSED);
    };
    const restore = () => root.classList.remove(DISMISSED);

    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("focusin", restore);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("focusin", restore);
      restore();
    };
  }, []);

  return null;
}
