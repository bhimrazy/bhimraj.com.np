import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Code, Note, StepBadge } from "./kit";

const STEPS: readonly { id: string; text: ReactNode }[] = [
  {
    id: "fork",
    text: (
      <>
        A fork opens a pull request. A bundle-size workflow builds it with{" "}
        <Code>pull_request_target</Code>.
      </>
    ),
  },
  {
    id: "cache",
    text: "The fork's code writes a poisoned pnpm store into the shared Actions cache.",
  },
  {
    id: "restore",
    text: (
      <>
        Hours later, the release workflow on <Code>main</Code> restores that
        cache.
      </>
    ),
  },
  {
    id: "token",
    text: "The attacker's code reads the OIDC token from the runner's memory.",
  },
  {
    id: "publish",
    text: "It publishes 84 versions to npm, with valid provenance.",
  },
];

/** How a fork's pull request ended in 84 signed npm releases (TanStack, May 2026). */
export function TanStackSequence() {
  return (
    <div>
      <ol>
        {STEPS.map((step, i) => {
          const last = i === STEPS.length - 1;
          return (
            // The badge column carries a rule down to the next step.
            <li
              key={step.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3"
            >
              <div className="flex flex-col items-center">
                <StepBadge n={i + 1} highlight={last} />
                {last ? null : (
                  <span
                    aria-hidden="true"
                    className="w-px flex-1 bg-site-border"
                  />
                )}
              </div>
              <p
                className={cn(
                  "-mt-1 mb-3 rounded-lg border px-3 py-1.5 text-sm leading-relaxed",
                  last
                    ? "mb-0 border-site-accent bg-site-accent-subtle text-site-text"
                    : "border-transparent text-site-text-secondary",
                )}
              >
                {step.text}
              </p>
            </li>
          );
        })}
      </ol>
      <Note>
        TanStack's fixes: no caches in release workflows, no{" "}
        <Code>pull_request_target</Code>, every action pinned to a SHA.
      </Note>
    </div>
  );
}
