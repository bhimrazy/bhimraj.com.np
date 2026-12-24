"use client";

import { type ReactNode, useId, useState } from "react";
import { AiChip, aiReason } from "./ai-label";
import type { AiMode } from "./catalog";

/** The lesson's facts on one line, ending in its AI chip; the chip opens the reason. */
export function LessonMeta({
  ai,
  children,
}: {
  ai?: AiMode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-mono text-xs text-site-text-tertiary">{children}</p>
        {ai && (
          <AiChip
            mode={ai}
            expanded={open}
            controls={reasonId}
            onToggle={() => setOpen((o) => !o)}
          />
        )}
      </div>
      {ai && (
        <p
          id={reasonId}
          hidden={!open}
          className="mt-2 max-w-measure text-sm leading-relaxed text-pretty text-site-text-secondary"
        >
          {aiReason(ai)}
        </p>
      )}
    </div>
  );
}
