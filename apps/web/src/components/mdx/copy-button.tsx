"use client";

import { CheckIcon, CopyIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/**
 * Copies the code of the `<pre>` it sits in, or sits next to (lessons).
 * Shown on hover/focus, always on touch. On touch it grows to 40px and shifts
 * toward the corner, so the icon stays in the same spot.
 */
export function CopyButton({
  label = "Copy code",
  always = false,
}: {
  label?: string;
  /** Visible without hover. */
  always?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (button: HTMLButtonElement) => {
    const pre =
      button.closest("pre") ?? button.parentElement?.querySelector("pre");
    const code = pre?.querySelector("code");
    // A folded file hides lines from innerText; its Shiki lines are joined by
    // newline text, so textContent has them all.
    const folded = button.closest("[data-folded]") !== null;
    try {
      // innerText keeps the line breaks of the rendered code; textContent can
      // drop them. A closed <details> renders no text, so innerText is empty there.
      const text = folded
        ? code?.textContent
        : // eslint-disable-next-line unicorn/prefer-dom-node-text-content -- see above
          code?.innerText || code?.textContent;
      await navigator.clipboard.writeText(text ?? "");
    } catch {
      return; // Clipboard permission denied or unavailable.
    }
    capture("code_copied", { slug: window.location.pathname });
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={copied ? "Copied" : label}
      onClick={(e) => copy(e.currentTarget)}
      className={cn(
        "absolute top-2.5 right-2.5 size-7 bg-site-bg-secondary text-site-text-tertiary opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent focus-visible:outline-solid data-[copied=true]:text-site-accent pointer-coarse:top-1 pointer-coarse:right-1 pointer-coarse:size-10 pointer-coarse:opacity-100 [&_svg]:size-3.5",
        always && "opacity-100",
      )}
      data-copied={copied}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  );
}
