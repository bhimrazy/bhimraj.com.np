import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { splitCode } from "./code-children";
import { kicker } from "./frame";

const LANGUAGES = ["Python", "Rust"] as const;

/**
 * `<Compare>`: a ```python fence, then a ```rust fence. Side by side from
 * `md` (comparing needs both in view, so no tabs), stacked with Python first
 * below. `wide` takes the 56rem column at `xl`, for lines past ~42 characters.
 */
export function Compare({
  wide = false,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) {
  const { code, rest } = splitCode(children);
  if (code.length !== 2 || rest.length > 0) {
    throw new Error(
      `<Compare> takes exactly two code fences (Python, then Rust) and nothing else; got ${code.length} fences and ${rest.length} other children.`,
    );
  }
  return (
    <figure
      data-practice
      data-compare
      aria-label="The same program in Python and in Rust"
      className={cn(
        "not-prose overflow-hidden rounded-xl border border-site-border bg-site-card dark:border-white/8",
        wide && "xl:w-[56rem]",
      )}
    >
      <div className="grid divide-y divide-site-border md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-white/8">
        {code.map((block, i) => (
          <div key={LANGUAGES[i]} data-practice-code className="min-w-0">
            <p
              className={cn(
                kicker,
                "border-site-border border-b px-4 py-2.5 text-site-text-secondary sm:px-5 dark:border-white/8",
              )}
            >
              {LANGUAGES[i]}
            </p>
            {block}
          </div>
        ))}
      </div>
    </figure>
  );
}
