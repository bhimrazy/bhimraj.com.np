"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kicker } from "./chrome";
import { SolutionConfirm } from "./exercise-help";
import { reveal } from "./practice/frame";

/**
 * Keeps a `<Files solution>` card folded until the learner confirms, as an
 * exercise's solution does. The card is rendered on the server and passed in.
 */
export function FilesSolution({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  const [state, setState] = useState<"closed" | "confirm" | "open">("closed");
  const id = useId();
  const shown = useRef<HTMLDivElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);

  // Focus follows the learner's choice (the solution, or back to the
  // button after "Not now"), but not on the first render.
  useEffect(() => {
    if (!asked.current) return;
    if (state === "open") shown.current?.focus();
    if (state === "closed") showButton.current?.focus();
  }, [state]);

  if (state === "open") {
    return (
      <div
        ref={shown}
        tabIndex={-1}
        className={cn("not-prose my-10 outline-none", reveal)}
      >
        {children}
      </div>
    );
  }
  return (
    <div
      data-practice
      className="not-prose my-10 space-y-3 rounded-xl border border-dashed border-site-border px-4 py-3 sm:px-5 dark:border-white/10"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className={cn(kicker, "text-site-text-secondary")}>
          Solution
          <span className="ml-2 font-sans text-xs tracking-normal text-site-text-tertiary normal-case">
            {count === 1 ? "1 file" : `${count} files`}, hidden
          </span>
        </p>
        {/* Toggles the confirm, like an exercise's "Show solution". */}
        <Button
          type="button"
          variant="outline-strong"
          size="touch-sm"
          ref={showButton}
          aria-expanded={state === "confirm"}
          aria-controls={state === "confirm" ? id : undefined}
          onClick={() => {
            asked.current = true;
            setState(state === "confirm" ? "closed" : "confirm");
          }}
        >
          Show solution
        </Button>
      </div>
      {state === "confirm" && (
        <SolutionConfirm
          id={id}
          checks={null}
          nextHint={null}
          onHint={() => {}}
          onShow={() => setState("open")}
          onCancel={() => setState("closed")}
        />
      )}
    </div>
  );
}
