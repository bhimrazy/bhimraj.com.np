"use client";

import { useEffect } from "react";

/**
 * Opens the collapsed part of the References when the URL points inside it.
 * Chromium does this itself; Safari and Firefox don't open a closed
 * <details> on fragment navigation.
 */
export default function OpenReferenceOnHash() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      const details = target?.closest<HTMLDetailsElement>("details.ref-more");
      if (!target || !details || details.open) return;
      details.open = true;
      target.scrollIntoView();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return null;
}
