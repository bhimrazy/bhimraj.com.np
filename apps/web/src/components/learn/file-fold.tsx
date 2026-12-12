"use client";

import { type ReactNode, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FOLD_AT } from "./project";

/**
 * One file of a `<Files>` block. A file longer than `FOLD_AT` lines starts
 * folded to its first lines and its changed lines (marked by the Shiki fold
 * transformer); Copy still copies the whole file.
 */
export function FileFold({
  lines,
  children,
}: {
  lines: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (lines <= FOLD_AT) return children;
  return (
    <div data-folded={open ? undefined : ""}>
      <div id={id}>{children}</div>
      <div className="border-t border-site-border px-4 py-2 sm:px-5 dark:border-white/8">
        <Button
          type="button"
          variant="underline"
          size="inline"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {open ? "Show only the changed lines" : `Show all ${lines} lines`}
        </Button>
      </div>
    </div>
  );
}
