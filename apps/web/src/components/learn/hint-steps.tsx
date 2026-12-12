"use client";

import { useEffect, useRef, useState } from "react";
import { type HintContent, HintLadder } from "./exercise-help";

/**
 * The hint ladder outside an exercise (a local task checked in the
 * learner's terminal). Opened hints aren't stored: there is no item to
 * store them with.
 */
export function HintSteps({ hints }: { hints: HintContent[] }) {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const asked = useRef(false);

  // The button can vanish after the last hint, so focus goes to the new one.
  useEffect(() => {
    if (asked.current && open > 0) {
      (list.current?.lastElementChild as HTMLElement | null)?.focus();
    }
  }, [open]);

  return (
    <section data-practice aria-label="Hints" className="not-prose my-10">
      <HintLadder
        hints={hints}
        open={open}
        listRef={list}
        onOpenNext={() => {
          asked.current = true;
          setOpen((n) => n + 1);
        }}
      />
    </section>
  );
}
