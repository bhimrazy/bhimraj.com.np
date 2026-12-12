import { CheckIcon, Cross2Icon } from "@radix-ui/react-icons";
import type { ReactNode } from "react";
import { Figure } from "@/components/mdx/figure";
import { cn } from "@/lib/utils";
import { Caption } from "./caption";
import { FIGURES } from "./captions";
import { CHECK_EXAMPLE, rustVec, topWords } from "./model";

const { test, text, k, starter } = CHECK_EXAMPLE;
const expected = rustVec(topWords(text, k));
const call = `top_words("${text}", ${k})`;

function Arrow() {
  return (
    <span
      aria-hidden
      className="self-center text-site-text-tertiary max-sm:rotate-90 max-sm:self-start max-sm:pl-3"
    >
      →
    </span>
  );
}

function Box({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-site-border px-3 py-2.5",
        className,
      )}
    >
      <p className="text-2xs text-site-text-tertiary">{title}</p>
      <div className="mt-1 font-mono text-site-text text-xs">{children}</div>
    </div>
  );
}

function Outcome({ pass, yours }: { pass: boolean; yours: string }) {
  const Icon = pass ? CheckIcon : Cross2Icon;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 text-xs">
      <span className="text-site-text-secondary">Your result</span>
      <span className="font-mono text-site-text">{yours}</span>
      <span className="text-site-text-secondary">Expected</span>
      <span className="font-mono text-site-text">{expected}</span>
      <span
        className={cn(
          "col-span-2 mt-1 flex items-center gap-1.5 font-medium font-sans",
          pass ? "text-site-success" : "text-site-danger",
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {pass ? "Equal: the check passes" : "Not equal: the check fails"}
      </span>
    </div>
  );
}

/** How Check tests a function, with lesson 4's `keeps_only_k_words`. */
export function CheckFlow({
  label = FIGURES.CheckFlow.label,
  caption = FIGURES.CheckFlow.caption,
}: {
  label?: string;
  caption?: ReactNode;
}) {
  return (
    <Figure label={label} caption={<Caption>{caption}</Caption>}>
      <div className="[font-variant-ligatures:none]">
        <p className="font-mono text-site-text-secondary text-xs leading-relaxed">
          <span className="block text-site-text-tertiary">
            #[test] fn {test}()
          </span>
          assert_eq!(<span className="text-site-text">{call}</span>,{" "}
          <span className="whitespace-nowrap text-site-text">
            vec!{expected}
          </span>
          );
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <Box title="input" className="shrink-0 whitespace-nowrap">
            &quot;{text}&quot;, {k}
          </Box>
          <Arrow />
          <Box title="your function" className="shrink-0 whitespace-nowrap">
            top_words(text, k)
          </Box>
          <Arrow />
          <div className="grid min-w-0 flex-1 gap-2">
            <Box title="the starter">
              <Outcome pass={false} yours={starter} />
            </Box>
            <Box title="after your fix">
              <Outcome pass yours={expected} />
            </Box>
          </div>
        </div>
      </div>
    </Figure>
  );
}
