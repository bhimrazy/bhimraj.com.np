import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { kicker } from "../chrome";
import { hangingIndent, nodeText } from "../editor/hanging-indent";
import { splitCode } from "./code-children";

const LANGUAGES = ["Python", "Rust"] as const;

/** Longest line that fits in one half of a side-by-side pair at 46rem. */
const HALF_WIDTH_CHARS = 41;

/**
 * `<Compare>`: a ```python fence, then a ```rust fence. Side by side from
 * `lg` when every line fits a half (comparing needs both in view, so no
 * tabs); otherwise stacked, Python first, so neither half scrolls. On phones
 * long lines wrap under their indent (globals.css).
 */
export function Compare({ children }: { children: ReactNode }) {
  const { code, rest } = splitCode(children);
  if (code.length !== 2 || rest.length > 0) {
    throw new Error(
      `<Compare> takes exactly two code fences (Python, then Rust) and nothing else; got ${code.length} fences and ${rest.length} other children.`,
    );
  }
  const fits = code.every((block) =>
    nodeText(block)
      .split("\n")
      .every((line) => line.length <= HALF_WIDTH_CHARS),
  );
  return (
    <figure
      data-practice
      data-compare
      aria-label="The same program in Python and in Rust"
      className="not-prose overflow-hidden rounded-xl border border-site-border bg-site-card dark:border-white/8"
    >
      <div
        className={cn(
          "grid divide-y divide-site-border dark:divide-white/8",
          fits && "lg:grid-cols-2 lg:divide-x lg:divide-y-0",
        )}
      >
        {code.map((block, i) => (
          <div key={LANGUAGES[i]} data-practice-code className="min-w-0">
            <p
              className={cn(
                kicker,
                "border-b border-site-border px-4 py-2.5 text-site-text-secondary sm:px-5 dark:border-white/8",
              )}
            >
              {LANGUAGES[i]}
            </p>
            {hangingIndent(block)}
          </div>
        ))}
      </div>
    </figure>
  );
}
