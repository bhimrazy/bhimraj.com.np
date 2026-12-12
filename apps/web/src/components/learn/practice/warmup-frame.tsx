"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kicker } from "../chrome";

const InWarmup = createContext(false);

/** Questions inside a warm-up drop their own frame and share this one. */
export const useInWarmup = () => useContext(InWarmup);

/**
 * A quiet frame for retrieval questions from earlier lessons. Never blocks
 * the lesson: "Skip warm-up" folds it to one line, and the same button (it
 * keeps focus) brings it back.
 */
export function WarmupFrame({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  const headingId = useId();
  return (
    <section
      data-practice
      aria-labelledby={headingId}
      className="not-prose my-10 rounded-xl border border-site-border border-dashed bg-site-bg-secondary/40 dark:border-white/10 dark:bg-site-card/50"
    >
      <div className="flex items-center justify-between gap-x-4 px-4 py-1 sm:px-5">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 py-2.5">
          <h3 id={headingId} className={cn(kicker, "text-site-text-secondary")}>
            Warm-up
          </h3>
          <p className="text-site-text-tertiary text-xs">
            {open
              ? `${count} ${count === 1 ? "question" : "questions"} from earlier lessons`
              : "skipped"}
          </p>
        </div>
        <Button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
          variant="underline"
          size="inline"
          className="shrink-0"
        >
          {open ? "Skip warm-up" : "Show warm-up"}
        </Button>
      </div>
      <div
        id={bodyId}
        hidden={!open}
        className="border-site-border border-t dark:border-white/8"
      >
        <InWarmup.Provider value>{children}</InWarmup.Provider>
      </div>
    </section>
  );
}
