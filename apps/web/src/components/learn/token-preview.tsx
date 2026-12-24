import { cn } from "@/lib/utils";
import { DEMO_SENTENCE, tokenizeViews } from "./figures/model";

/** Below this an id is a single byte; from here on, a merge. */
const FIRST_MERGE = 256;

/** The Rust course's picture: a sentence, cut up by the tokenizer it builds. */
export function TokenPreview({ className }: { className?: string }) {
  const { pieces } = tokenizeViews(DEMO_SENTENCE).bpe;
  return (
    <div
      aria-hidden
      className={cn(
        "@container grid place-content-center justify-items-center gap-3 bg-site-bg-secondary px-4 font-mono sm:gap-5",
        className,
      )}
    >
      <p className="text-sm text-site-text-secondary @md:text-lg">
        &quot;{DEMO_SENTENCE}&quot;
      </p>
      <ol className="flex flex-wrap justify-center gap-1 @md:max-w-105 @md:gap-1.5">
        {pieces.map(({ text, id }, i) => (
          <li
            // eslint-disable-next-line react/no-array-index-key -- pieces repeat; position is the identity.
            key={i}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={cn(
                "rounded-md border px-1.5 py-0.5 text-sm @md:px-2 @md:py-1 @md:text-lg",
                id < FIRST_MERGE
                  ? "border-site-border bg-site-card text-site-text-tertiary"
                  : "border-site-accent/50 bg-site-accent/10 text-site-accent-text",
              )}
            >
              {text === " " ? "␣" : text}
            </span>
            <span className="text-3xs text-site-text-tertiary tabular-nums @md:text-xs">
              {id}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
