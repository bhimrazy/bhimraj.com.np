import { cn } from "@/lib/utils";
import { kicker } from "./frame";
import type { RecordedOutput } from "./recorded-output";

/**
 * What the code printed when the lesson checker ran it. Plain text, no
 * parsing: a stand-in for the runner's result panel, and its offline
 * fallback.
 */
export function RecordedResult({
  output,
  expect,
}: {
  output: RecordedOutput;
  expect?: string;
}) {
  // Both streams, in the order a terminal shows them for a short program:
  // what it printed, then the panic, warning or `dbg!` line.
  const text = [output.stdout, output.stderr]
    .map((part) => part.trimEnd())
    .filter(Boolean)
    .join("\n");
  const label =
    !output.success && expect
      ? "Output · the error this lesson is about"
      : "Output";
  return (
    <div className="overflow-hidden rounded-lg border border-site-border dark:border-white/10">
      <p
        className={cn(
          kicker,
          "flex flex-wrap justify-between gap-x-4 border-site-border border-b bg-site-bg-secondary/60 px-3 py-2 text-site-text-secondary dark:border-white/10 dark:bg-site-bg-secondary/40",
        )}
      >
        <span>{label}</span>
        {output.rustVersion && (
          <span className="text-site-text-tertiary normal-case tracking-normal">
            Recorded on Rust {output.rustVersion}
          </span>
        )}
      </p>
      <section
        aria-label="Program output"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: long compiler lines scroll sideways; the keyboard needs to reach them
        tabIndex={0}
        className="overflow-x-auto rounded-b-lg focus-visible:outline-2 focus-visible:outline-site-accent focus-visible:-outline-offset-2"
      >
        <pre className="m-0 w-max min-w-full bg-transparent px-3 py-3 font-mono text-[0.8125rem] text-site-text leading-relaxed">
          {text || "(no output)"}
        </pre>
      </section>
    </div>
  );
}
