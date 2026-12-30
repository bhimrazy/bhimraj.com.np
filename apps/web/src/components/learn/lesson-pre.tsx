"use client";

import {
  type ComponentPropsWithoutRef,
  useEffect,
  useRef,
  useState,
} from "react";
import { CopyButton } from "@/components/mdx/copy-button";
import { cn } from "@/lib/utils";

/**
 * Code blocks get a copy button, as on the blog. The button sits in a wrapper
 * beside the `<pre>`, not inside it, so it stays put while the code scrolls.
 * A block joins the tab order only while it overflows sideways, so keyboard
 * users can scroll it; the rest stay out, and a lesson's many snippets don't
 * stand between one runnable block and the next.
 */
export function LessonPre({
  className,
  children,
  copy = true,
  gutter = false,
  label = "Code",
  copyLabel,
  alwaysShowCopy = false,
  ...props
}: ComponentPropsWithoutRef<"pre"> & {
  /** Off for text to read, not paste (a Terminal's expected output). */
  copy?: boolean;
  /** Keeps the copy button out of the scrolling area, so it covers no text. */
  gutter?: boolean;
  /** Names the block for screen readers while it scrolls. */
  label?: string;
  /** The copy button's name, where "Copy code" isn't clear enough. */
  copyLabel?: string;
  /** Keeps the copy button visible without hover (Terminal commands). */
  alwaysShowCopy?: boolean;
}) {
  const ref = useRef<HTMLPreElement>(null);
  const [scrolls, setScrolls] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={cn("lesson-pre group relative", gutter && copy && "pr-11")}>
      <pre
        ref={ref}
        className={cn(
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent",
          className,
        )}
        {...props}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be focusable to scroll by keyboard.
        tabIndex={scrolls ? 0 : -1}
        {...(scrolls && { role: "region", "aria-label": label })}
      >
        {children}
      </pre>
      {copy && <CopyButton label={copyLabel} always={alwaysShowCopy} />}
    </div>
  );
}
