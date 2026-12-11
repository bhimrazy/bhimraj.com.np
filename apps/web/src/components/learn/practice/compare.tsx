import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { kicker } from "../chrome";
import { hangingIndent } from "../editor/hanging-indent";
import { splitCode } from "./code-children";

const LANGUAGES = ["Python", "Rust"] as const;

/**
 * `<Compare>`: a ```python fence, then a ```rust fence. Side by side once
 * both fit (comparing needs both in view, so no tabs), stacked with Python
 * first below that. `wide` reaches right to 56rem at `xl` for lines past ~42
 * characters, and stacks below `xl` rather than scroll sideways. On phones
 * long lines wrap under their indent (globals.css).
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
      <div
        className={cn(
          "grid divide-y divide-site-border dark:divide-white/8",
          wide
            ? "xl:grid-cols-2 xl:divide-x xl:divide-y-0"
            : "lg:grid-cols-2 lg:divide-x lg:divide-y-0",
        )}
      >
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
            {hangingIndent(block)}
          </div>
        ))}
      </div>
    </figure>
  );
}
