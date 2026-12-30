import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PathStrip, type StationId } from "./attack-path";
import {
  type ChapterId,
  CHAPTERS,
  FIXES,
  type Level as LevelId,
  levelLabel,
  LEVELS,
  TRY_IT,
} from "./guide-data";
import { Code, StepBadge } from "./kit";

const PILL: Record<LevelId, string> = {
  start: "border-site-accent bg-site-accent-subtle text-site-accent-text",
  "level-up": "border-site-border-hover text-site-text-secondary",
  advanced: "border-site-border-hover bg-site-bg-tertiary text-site-text",
};

function Pill({ of }: { of: LevelId }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs",
        PILL[of],
      )}
    >
      {levelLabel(of)}
    </span>
  );
}

/**
 * A fix's level, shown just above its H3. It sits outside the heading so the
 * heading's id and TOC entry stay plain.
 */
export function Level({ of }: { of: LevelId }) {
  return (
    <p data-level={of} className="not-prose mt-10 mb-0">
      <Pill of={of} />
    </p>
  );
}

/** Frame shared by the guide's own blocks, matching `<Figure>`. */
function Panel({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "not-prose my-10 rounded-xl border border-site-border bg-site-card p-4 sm:p-6",
        className,
      )}
    >
      <p className="mb-4 font-mono text-xs tracking-widest text-site-text-secondary uppercase">
        {label}
      </p>
      {children}
    </section>
  );
}

const LINK =
  "rounded-sm text-site-text underline decoration-site-accent/55 underline-offset-[0.2em] hover:text-site-accent-text focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:outline-none";

/** After the three first steps: ways to read the rest of the guide. */
export function UseThisGuide() {
  return (
    <Panel label="How to use this guide">
      <dl className="grid gap-4 text-sm leading-relaxed sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-6">
        <dt className="font-display text-base font-medium text-site-text">
          In a hurry
        </dt>
        <dd className="-mt-3 text-site-text-secondary sm:mt-0">
          Try the{" "}
          <a href="#three-first-steps" className={LINK}>
            three first steps
          </a>{" "}
          above. Each starts with one command.
        </dd>
        <dt className="font-display text-base font-medium text-site-text">
          Leaking now
        </dt>
        <dd className="-mt-3 text-site-text-secondary sm:mt-0">
          Go straight to{" "}
          <a href="#when-something-leaks" className={LINK}>
            When something leaks
          </a>
          .
        </dd>
        <dt className="font-display text-base font-medium text-site-text">
          Going further
        </dt>
        <dd className="-mt-3 text-site-text-secondary sm:mt-0">
          <span className="block">Every fix in the chapters has a level:</span>
          <span className="mt-2 flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <Pill key={l.id} of={l.id} />
            ))}
          </span>
          <span className="mt-2 block">
            Start here is for everyone; most steps take a few minutes. Level up
            is for teams and real users. Advanced is for people who run
            infrastructure or publish packages.
          </span>
        </dd>
      </dl>
    </Panel>
  );
}

const STRIP: Record<ChapterId, StationId | "all"> = {
  device: "device",
  secrets: "all",
  agents: "all",
  deps: "deps",
  ci: "ci",
  servers: "prod",
};

/**
 * Opens a chapter: where it sits on the path, the incident it starts from
 * (children), what you'll do, and the chapter's Start here fixes.
 */
export function ChapterStart({
  chapter,
  children,
}: {
  chapter: ChapterId;
  children: ReactNode;
}) {
  const index = CHAPTERS.findIndex((c) => c.id === chapter);
  const info = CHAPTERS[index];
  if (!info) throw new Error(`Unknown chapter: ${chapter}`);
  const fixes = FIXES.filter((f) => f.chapter === chapter);
  const start = fixes.filter((f) => f.level === "start");
  const more = fixes.length - start.length;

  return (
    <section
      aria-label={`Chapter ${index + 1} of ${CHAPTERS.length}: ${info.name}`}
      className="not-prose my-8 rounded-xl border border-site-border bg-site-card p-4 sm:p-6"
    >
      <p className="mb-4 font-mono text-xs tracking-widest text-site-accent-text uppercase">
        Chapter {index + 1} of {CHAPTERS.length}
      </p>
      <PathStrip lit={STRIP[chapter]} />
      <div className="mt-5 space-y-3 text-base leading-relaxed text-site-text-secondary">
        {children}
      </div>
      <p className="mt-4 text-base leading-relaxed text-site-text">
        {info.doing}
      </p>
      <div className="mt-5 rounded-lg border border-site-accent/40 bg-site-accent-subtle p-3 sm:p-4">
        <p className="mb-2 font-mono text-xs text-site-accent-text">
          Start here
        </p>
        <ul className="space-y-1.5 text-sm">
          {start.map((f) => (
            <li key={f.id} className="flex gap-2">
              <span aria-hidden="true" className="text-site-accent-text">
                →
              </span>
              <a href={f.href} className={LINK}>
                {f.title}
              </a>
            </li>
          ))}
        </ul>
        {more > 0 && (
          <p className="mt-3 text-sm text-site-text-secondary">
            Then {more} more {more === 1 ? "fix" : "fixes"} for when you have
            more time.
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * Three first steps, each with one command. `next` is the shorter closing
 * version, pointing at the project-level steps instead.
 */
export function TryIt({ next = false }: { next?: boolean }) {
  const steps = next ? TRY_IT.next : TRY_IT.first;
  return (
    <Panel label={next ? "Next, for each project" : "Try it yourself"}>
      <ol className="grid gap-3">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className="flex gap-3 rounded-lg border border-site-border p-3 sm:p-4"
          >
            <StepBadge n={i + 1} highlight={!next && i === 0} />
            <div className="min-w-0 space-y-1.5">
              <p className="font-display text-base font-medium text-site-text">
                <a href={s.href} className={LINK}>
                  {s.title}
                </a>
              </p>
              <p className="text-sm leading-relaxed text-site-text-secondary">
                {s.line}
              </p>
              {s.command && (
                <p className="text-site-text-tertiary">
                  {s.where && (
                    <span className="mr-2 font-mono text-xs">{s.where}</span>
                  )}
                  <Code>{s.command}</Code>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm leading-relaxed text-site-text-secondary">
        {next
          ? "Each one is a small pull request. Do one project first, then copy it to the rest."
          : "Pick one and do it now. The links lead to the full steps and the reasons."}
      </p>
    </Panel>
  );
}
