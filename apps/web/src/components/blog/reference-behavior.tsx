"use client";

import { useEffect } from "react";

const DISMISSED = "ref-preview-dismissed";

/**
 * Two small behaviours for the References:
 * - Opens the collapsed part of the list when the URL points inside it.
 *   Chromium does this itself; Safari and Firefox don't open a closed
 *   <details> on fragment navigation.
 * - Escape hides the hover preview of a marker (WCAG 1.4.13). The preview is
 *   CSS-only, so this sets a class on <html> until the pointer or focus moves.
 */
export default function ReferenceBehavior() {
  useEffect(() => {
    const root = document.documentElement;
    const openFromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      const details = target?.closest<HTMLDetailsElement>("details.ref-more");
      if (!target || !details || details.open) return;
      details.open = true;
      target.scrollIntoView();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") root.classList.add(DISMISSED);
    };
    const restore = () => root.classList.remove(DISMISSED);

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", restore);
    window.addEventListener("focusin", restore);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", restore);
      window.removeEventListener("focusin", restore);
      restore();
    };
  }, []);

  return null;
}
