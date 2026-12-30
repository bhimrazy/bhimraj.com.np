"use client";

import { CheckIcon, CopyIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { lessonTutorPrompt } from "../tutor-prompt";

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
  /** Rust courses only: adds the Rust rules to the tutor prompt. */
  rustVersion?: string;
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
        : lessonTutorPrompt(markdown, { title, rustVersion });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setFailed(true);
      return;
    }
    setFailed(false);
    setCopied(what);
    window.clearTimeout(timer.current);
    // The prompt's note is worth reading, so it stays up longer.
    timer.current = window.setTimeout(
      () => setCopied(null),
      what === "prompt" ? 8000 : 2000,
    );
  };

  const button = cn(
    "inline-flex h-11 items-center gap-1.5 rounded-md px-1.5 text-xs text-site-text-secondary transition-colors hover:bg-site-bg-secondary hover:text-site-text motion-reduce:transition-none md:pointer-fine:h-8 [&_svg]:size-3.5",
    focusRing,
  );
  return (
    <div className={className}>
      <div className="-mx-1.5 flex flex-wrap items-center">
        <button
          type="button"
          onClick={() => copy("markdown")}
          className={button}
        >
          {copied === "markdown" ? (
            <CheckIcon aria-hidden className="text-site-accent" />
          ) : (
            <CopyIcon aria-hidden />
          )}
          {copied === "markdown" ? "Copied as Markdown" : "Copy as Markdown"}
        </button>
        <button
          type="button"
          onClick={() => copy("prompt")}
          className={button}
          title="A prompt that asks an AI assistant for hints and explanations, not answers"
        >
          {copied === "prompt" ? (
            <CheckIcon aria-hidden className="text-site-accent" />
          ) : (
            <CopyIcon aria-hidden />
          )}
          {copied === "prompt" ? "Copied tutor prompt" : "Copy tutor prompt"}
        </button>
      </div>
      {/* The failure is shown too: a button that silently does nothing looks broken. */}
      <p
        aria-live="polite"
        className={cn(
          "max-w-72 text-xs leading-relaxed text-pretty text-site-text-secondary",
          failed || copied === "prompt" ? "mt-1 mb-2" : "sr-only",
        )}
      >
        {failed
          ? "Couldn't copy: this browser blocked the clipboard. Select the lesson text and copy it instead."
          : copied === "markdown"
            ? "Lesson copied as Markdown."
            : copied === "prompt"
              ? "Tutor prompt copied. It asks the AI for hints and explanations, not answers; assistants don't always follow it."
              : null}
      </p>
    </div>
  );
}
