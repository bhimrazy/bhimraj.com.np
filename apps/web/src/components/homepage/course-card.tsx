import Link from "next/link";
import type { ReactNode } from "react";
import { courseHref, courseLength } from "@/components/learn/catalog";
import type { Course } from "@/components/learn/courses";
import { getOutline } from "@/components/learn/lessons";
import { lab } from "@/components/learn/robotics";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { cn } from "@/lib/utils";

const WHERE = [
  ["browser", "In your browser"],
  ["local", "On your machine"],
] as const;

/** Counts come from the outline, so they follow the lessons. */
export function CourseCard({ course }: { course: Course }) {
  const stages = getOutline(course).filter((s) => !s.optional && !s.planned);
  const { lessons, hours } = courseLength(stages);

  return (
    <OwnCard
      href={courseHref(course)}
      kind="My course"
      lessons={lessons}
      time={`about ${hours} hours`}
      title={course.title}
      promise={course.promise}
      // The speed-up is from lesson 7.3.
      more="On my machine the finished tokenizer trains about 8× faster than the pure-Python one and encodes about 80× faster."
      action="Start the course"
    >
      {WHERE.map(([where, label]) => (
        <Steps
          key={where}
          label={label}
          steps={stages
            .filter((s) => s.where === where)
            .map((s) => ({ n: s.n, title: s.title }))}
        />
      ))}
    </OwnCard>
  );
}

export function LabCard() {
  return (
    <OwnCard
      href={lab.path}
      kind="My virtual lab"
      lessons={lab.steps.length}
      time={`about ${lab.minutes} minutes`}
      title={lab.title}
      promise={lab.promise}
      action="Start building"
    >
      <Steps
        label="In your browser"
        steps={lab.steps.map((s, i) => ({ n: i + 1, title: s.name }))}
      />
    </OwnCard>
  );
}

/**
 * One of his own courses, above the paths. Padding and the column gap match
 * the path cards, so the lesson list starts on the same edge as the
 * right-hand card below.
 */
function OwnCard({
  href,
  kind,
  lessons,
  time,
  title,
  promise,
  more,
  action,
  children,
}: {
  href: string;
  kind: string;
  lessons: number;
  time: string;
  title: string;
  promise: string;
  more?: string;
  action: string;
  children: ReactNode;
}) {
  const text =
    "mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary";
  return (
    <Link
      href={href}
      className={cn(
        surfaceInteractive,
        "group grid gap-6 p-5 sm:p-6 md:grid-cols-2 md:gap-4 lg:gap-5",
        focusRing,
      )}
    >
      <div className="flex flex-col">
        <p className="font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
          <span className="text-site-accent-text">{kind}</span> · free ·{" "}
          <span className="whitespace-nowrap">{lessons} lessons</span> ·{" "}
          <span className="whitespace-nowrap">{time}</span>
        </p>
        <h3 className="mt-2 font-display text-xl leading-snug font-semibold tracking-tight text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
          {title}
        </h3>
        <p className={text}>{promise}</p>
        {more && <p className={text}>{more}</p>}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-site-accent-text">
          {action}
          <span
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5"
          >
            →
          </span>
        </span>
      </div>
      <div className="hidden space-y-4 sm:block md:border-l md:border-site-border md:pl-6 dark:md:border-white/8">
        {children}
      </div>
    </Link>
  );
}

function Steps({
  label,
  steps,
}: {
  label: string;
  steps: { n: number; title: string }[];
}) {
  return (
    <div>
      <p className="font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
        {label}
      </p>
      <ol className="mt-2 space-y-1 text-sm">
        {steps.map((step) => (
          <li key={step.n} className="flex gap-3">
            <span className="w-4 shrink-0 font-mono text-xs leading-5 text-site-text-tertiary">
              {step.n}
            </span>
            <span className="leading-5 text-site-text-secondary">
              {step.title}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
