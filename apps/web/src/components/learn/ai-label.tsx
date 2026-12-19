import {
  ChatBubbleIcon,
  EyeOpenIcon,
  MagicWandIcon,
  Pencil1Icon,
} from "@radix-ui/react-icons";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import type { AiMode } from "./catalog";

/**
 * The four ways a lesson asks you to use an AI assistant. Told apart by icon
 * and words, not colour; "Try it first" gets the one strong border because
 * it's the one that asks something of you.
 */
const AI_LABELS: Record<
  AiMode,
  { label: string; reason: string; Icon: typeof ChatBubbleIcon }
> = {
  "no-ai": {
    label: "Try it first",
    reason:
      "Try it on your own first and read the error yourself. Ask an AI after you've had a go.",
    Icon: Pencil1Icon,
  },
  ask: {
    label: "Ask, don't paste",
    reason:
      "Ask an AI to explain an error or an idea, never to write the code for you.",
    Icon: ChatBubbleIcon,
  },
  use: {
    label: "AI is fine here",
    reason: "Setup and small steps. Use whatever helps you keep moving.",
    Icon: MagicWandIcon,
  },
  review: {
    label: "AI writes, you review",
    reason: "Let an AI draft it, then explain every line before you keep it.",
    Icon: EyeOpenIcon,
  },
};

/** All four, one row each, for the course home. */
export function AiModes() {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {(Object.keys(AI_LABELS) as AiMode[]).map((mode) => {
        const { label, reason, Icon } = AI_LABELS[mode];
        return (
          <div key={mode} className="flex gap-3">
            <span
              aria-hidden
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-lg border text-site-text",
                mode === "no-ai"
                  ? "border-site-text"
                  : "border-site-border dark:border-white/10",
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm font-medium text-site-text">{label}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-pretty text-site-text-secondary">
                {reason}
              </dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * A small chip for a lesson's or an exercise's AI rule. A button, so the
 * reason (shown by the parent under `controls`) is reachable by touch and
 * keyboard, not only on hover.
 */
export function AiChip({
  mode,
  expanded,
  controls,
  onToggle,
}: {
  mode: AiMode;
  expanded: boolean;
  controls: string;
  onToggle: () => void;
}) {
  const { label, Icon } = AI_LABELS[mode];
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        // The button is the hit area (44px tall on touch); the pill inside is what shows.
        "relative inline-flex items-center rounded-full font-body text-2xs tracking-normal text-site-text-secondary normal-case transition-colors after:absolute after:-inset-x-1 after:-inset-y-1.5 hover:text-site-text aria-expanded:text-site-text pointer-coarse:min-h-11",
        focusRing,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
          // "AI is fine here" asks nothing, so it is the quiet one.
          mode === "use"
            ? "border-transparent text-site-text-tertiary"
            : "border-site-border dark:border-white/10",
        )}
      >
        <Icon aria-hidden className="size-3" />
        <span>
          <span className="sr-only">AI: </span>
          {label}
        </span>
      </span>
    </button>
  );
}

export function aiReason(mode: AiMode): string {
  return AI_LABELS[mode].reason;
}
