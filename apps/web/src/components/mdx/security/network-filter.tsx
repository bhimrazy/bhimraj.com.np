import { cn } from "@/lib/utils";
import { Note } from "./kit";

/** Example prompts; 203.0.113.7 is a documentation address (RFC 5737). */
const CONNECTIONS = [
  {
    program: "Safari",
    destination: "configuration.apple.com",
    verdict: "Allow",
    why: "Expected Apple service.",
  },
  {
    program: "svc-helper",
    tag: "new, unknown",
    destination: "203.0.113.7:22",
    verdict: "Block",
    why: "First connection from a program you don't know.",
    flagged: true,
  },
  {
    program: "node",
    destination: "registry.npmjs.org",
    verdict: "Allow",
    why: "Expected.",
  },
] as const;

/** What a per-app network filter shows: who is connecting where, and which one stands out. */
export function NetworkFilter() {
  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-site-border">
        <p className="border-b border-site-border bg-site-bg-secondary px-3 py-2 font-mono text-xs text-site-text-secondary sm:px-4">
          New outgoing connections
        </p>
        <ul className="divide-y divide-site-border">
          {CONNECTIONS.map((c) => {
            const flagged = "flagged" in c;
            return (
              <li
                key={c.program}
                className={cn(
                  "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-3 py-3 sm:px-4",
                  flagged && "bg-site-accent-subtle",
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-site-text">
                    {c.program}
                    {"tag" in c ? (
                      <span className="font-mono text-xs font-normal text-site-accent-text">
                        {c.tag}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 font-mono text-xs break-all text-site-text-secondary">
                    <span aria-hidden="true">→ </span>
                    {c.destination}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-site-text-secondary">
                    {c.why}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-md border px-2 py-0.5 font-mono text-xs",
                    flagged
                      ? "border-site-accent text-site-accent-text"
                      : "border-site-border text-site-text-secondary",
                  )}
                >
                  {c.verdict}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <Note>
        It can't judge traffic inside a program you already allowed, such as
        node or your browser.
      </Note>
    </div>
  );
}
