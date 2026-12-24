import { FileTextIcon } from "@radix-ui/react-icons";
import type { ReactNode } from "react";
import { words } from "@/lib/llm-server/texts";
import { cn } from "@/lib/utils";

/** What someone sent: a line of text, and the file they pasted with it. */
export function Message({
  file,
  children,
}: {
  file?: string;
  children: ReactNode;
}) {
  return (
    <div className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-site-bg-tertiary px-3.5 py-2 text-sm leading-snug text-site-text">
      {file && (
        <p className="mb-1 flex items-center gap-1.5 font-mono text-2xs text-site-text-secondary">
          <FileTextIcon aria-hidden className="size-3 shrink-0" />
          {file}
        </p>
      )}
      {children}
    </div>
  );
}

/**
 * An answer with its first `shown` words out. The whole text sits behind it,
 * unseen, so the card is its final height from the start.
 */
export function Answer({
  text,
  shown,
  live,
  after,
  className,
}: {
  text: string;
  shown: number;
  /** Right after the last word out, where the reader is looking. */
  live?: ReactNode;
  /** Under the answer once it is complete. */
  after?: ReactNode;
  className?: string;
}) {
  const all = words(text);
  const complete = shown >= all.length;
  return (
    <div className={cn("text-sm leading-relaxed text-site-text", className)}>
      <div className="grid *:col-start-1 *:row-start-1">
        <p aria-hidden className="invisible">
          {text}
        </p>
        <p>
          {all.slice(0, shown).join(" ")}
          {shown > 0 && !complete && (
            <span
              aria-hidden
              className="mx-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-site-accent"
            />
          )}
          {!complete && live && (
            <span className="font-mono text-2xs whitespace-nowrap text-site-text-secondary tabular-nums">
              {live}
            </span>
          )}
        </p>
      </div>
      <p className="mt-1.5 min-h-5 font-mono text-2xs leading-5 text-site-text-secondary tabular-nums">
        {complete && after}
      </p>
    </div>
  );
}

/** One person's chat, named. */
export function Chat({
  name,
  tone,
  className,
  children,
}: {
  name: string;
  tone: "you" | "ben";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-site-border bg-site-bg p-3.5 dark:border-white/8",
        className,
      )}
    >
      <p className="mb-3 flex items-center gap-2 text-xs font-medium text-site-text-secondary">
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full",
            tone === "you"
              ? "bg-site-accent forced-colors:bg-[CanvasText]"
              : "bg-site-info forced-colors:bg-[Highlight]",
          )}
        />
        {name}
      </p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
