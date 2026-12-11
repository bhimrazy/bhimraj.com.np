"use client";

import { CheckIcon, CopyIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { secondaryButton } from "./frame";
import { tutorPrompt } from "./tutor-prompt";

type Copied = "markdown" | "prompt" | null;

/**
 * "Copy as Markdown" and "Copy tutor prompt" for a lesson. `markdown` is the
 * lesson's plain export (no hidden tests or solutions).
 */
export function LessonTools({
  markdown,
  title,
  rustVersion,
  className,
}: {
  markdown: string;
  title: string;
  rustVersion: string;
  className?: string;
}) {
  const [copied, setCopied] = useState<Copied>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (what: Exclude<Copied, null>) => {
    const text =
      what === "markdown"
        ? markdown
        : tutorPrompt(markdown, { title, rustVersion });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setFailed(true);
      return;
    }
    setFailed(false);
    setCopied(what);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  };

  const button = cn(secondaryButton, "h-9 px-3 text-xs [&_svg]:size-3.5");
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => copy("markdown")}
          className={button}
        >
          {copied === "markdown" ? (
            <CheckIcon aria-hidden />
          ) : (
            <CopyIcon aria-hidden />
          )}
          Copy as Markdown
        </button>
        <button type="button" onClick={() => copy("prompt")} className={button}>
          {copied === "prompt" ? (
            <CheckIcon aria-hidden />
          ) : (
            <CopyIcon aria-hidden />
          )}
          Copy tutor prompt
        </button>
      </div>
      <p className="mt-2 text-pretty text-site-text-tertiary text-xs leading-relaxed">
        The tutor prompt asks an AI assistant for hints and explanations, not
        answers. Assistants don't always follow it.
      </p>
      <p aria-live="polite" className="sr-only">
        {failed
          ? "Couldn't copy. Your browser blocked the clipboard."
          : copied === "markdown"
            ? "Lesson copied as Markdown."
            : copied === "prompt"
              ? "Tutor prompt copied."
              : null}
      </p>
    </div>
  );
}
