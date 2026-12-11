import type { ReactNode } from "react";

/**
 * Lesson prose styles figcaptions (and numbers them); on the course home a
 * figure sits outside it, so the caption styles itself there.
 */
export function Caption({ children }: { children: ReactNode }) {
  return (
    <span className="mt-3.5 block text-[0.8125rem] text-site-text-secondary leading-relaxed [.article-prose_&]:mt-0 [.article-prose_&]:inline">
      {children}
    </span>
  );
}
