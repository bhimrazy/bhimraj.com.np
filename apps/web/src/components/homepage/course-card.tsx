import Link from "next/link";
import { courseHref, courseLength } from "@/components/learn/catalog";
import type { Course } from "@/components/learn/courses";
import { getOutline } from "@/components/learn/lessons";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { cn } from "@/lib/utils";

const WHERE = [
  ["browser", "In your browser"],
  ["local", "On your machine"],
] as const;

/**
 * His own course, above the paths. Counts come from the outline, so they
 * follow the lessons; the speed-up is from lesson 7.3. Padding and the
 * column gap match the path cards, so the stage list starts on the same
 * edge as the right-hand card below.
 */
export function CourseCard({ course }: { course: Course }) {
  const stages = getOutline(course).filter((s) => !s.optional && !s.planned);
  const { lessons, hours } = courseLength(stages);

  return (
    <Link
      href={courseHref(course)}
      className={cn(
        surfaceInteractive,
        "group grid gap-6 p-5 sm:p-6 md:grid-cols-2 md:gap-4 lg:gap-5",
        focusRing,
      )}
    >
      <div className="flex flex-col">
        <p className="font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
          <span className="text-site-accent-text">My course</span> · free ·{" "}
          <span className="whitespace-nowrap">{lessons} lessons</span> ·{" "}
          <span className="whitespace-nowrap">about {hours} hours</span>
        </p>
        <h3 className="mt-2 font-display text-xl leading-snug font-semibold tracking-tight text-pretty text-site-text transition-colors group-hover:text-site-accent-text">
          {course.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary">
          {course.promise}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary">
          On my machine the finished tokenizer trains about 8× faster than the
          pure-Python one and encodes about 80× faster.
        </p>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-site-accent-text">
          Start the course
          <span
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5"
          >
            →
          </span>
        </span>
      </div>

      <div className="hidden space-y-4 sm:block md:border-l md:border-site-border md:pl-6 dark:md:border-white/8">
        {WHERE.map(([where, label]) => (
          <div key={where}>
            <p className="font-mono text-2xs tracking-wider text-site-text-tertiary uppercase">
              {label}
            </p>
            <ol className="mt-2 space-y-1 text-sm">
              {stages
                .filter((s) => s.where === where)
                .map((stage) => (
                  <li key={stage.n} className="flex gap-3">
                    <span className="w-4 shrink-0 font-mono text-xs leading-5 text-site-text-tertiary">
                      {stage.n}
                    </span>
                    <span className="leading-5 text-site-text-secondary">
                      {stage.title}
                    </span>
                  </li>
                ))}
            </ol>
          </div>
        ))}
      </div>
    </Link>
  );
}
