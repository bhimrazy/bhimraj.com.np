"use client";

import { CheckIcon, Link2Icon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";

/** Copies the page's address. */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return; // Clipboard permission denied or unavailable.
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const Icon = copied ? CheckIcon : Link2Icon;
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-sm text-sm font-medium text-site-text-secondary transition-colors hover:text-site-text",
        focusRing,
      )}
    >
      <Icon className="size-4" aria-hidden />
      <span role="status">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}
