import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import {
  courseHref,
  liveCourses,
  requiredLessons,
} from "@/components/learn/catalog";
import { kicker } from "@/components/learn/chrome";
import {
  CourseProgressLine,
  StartButton,
} from "@/components/learn/course-home-client";
import { type Course, courses } from "@/components/learn/courses";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { getOutline } from "@/components/learn/lessons";
import { focusRing, surface } from "@/components/surface";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Free courses you work through in the browser: short lessons, real code you run on the page, and progress kept on your device.";

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: "Learn",
    description: DESCRIPTION,
    path: "/learn",
  });
}

/** Lists the live courses. A 404 while every course is a draft, so nothing leaks. */
export default function LearnPage() {
  const listed = liveCourses(courses);
  if (listed.length === 0) notFound();

  return (
    <main className="pb-24">
      <Container className="px-5 pt-28 sm:px-8 sm:pt-32">
        <header className="max-w-2xl">
          <p className={cn(kicker, "text-site-accent-text")}>Learn</p>
          <h1 className="mt-3 font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
            Courses
          </h1>
          <p className="mt-5 leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
            {DESCRIPTION}
          </p>
        </header>
        <ul className="mt-12 grid gap-6">
          {listed.map((course) => (
            <li key={course.id}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      </Container>
    </main>
  );
}

function CourseCard({ course }: { course: Course }) {
  const stages = getOutline(course);
  const written = stages.filter((s) => !s.planned);
  const planned = stages.filter((s) => s.planned && !s.writing && !s.optional);
  return (
    <CourseProgressProvider course={course.id}>
      <article
        aria-labelledby={`course-${course.slug}`}
        className={cn(surface, "p-5 sm:p-8")}
      >
        <h2
          id={`course-${course.slug}`}
          className="font-display text-2xl font-semibold tracking-tight text-balance text-site-text"
        >
          <Link
            href={courseHref(course)}
            className={cn(
              "rounded-sm transition-colors hover:text-site-accent-text",
              focusRing,
            )}
          >
            {course.title}
          </Link>
        </h2>
        <p className="mt-2 max-w-measure leading-relaxed text-pretty text-site-text-secondary">
          {course.promise}
        </p>

        <ol className="mt-6 space-y-1 text-sm">
          {written.map((stage) => (
            <li key={stage.n} className="flex gap-3">
              <span className="w-4 shrink-0 font-mono text-xs leading-5 text-site-text-tertiary">
                {stage.n}
              </span>
              <span className="text-site-text">
                {stage.title}
                <span className="text-site-text-tertiary">
                  {" "}
                  · {requiredLessons(stage).length} lessons · {stage.minutes}{" "}
                  min
                </span>
              </span>
            </li>
          ))}
        </ol>
        {planned.length > 0 && (
          <p className="mt-2 ml-7 text-sm leading-relaxed text-pretty text-site-text-tertiary">
            Planned next: {planned.map((s) => s.title).join(" → ")}
          </p>
        )}

        <div className="mt-6 space-y-3">
          <CourseProgressLine stages={stages} />
          <StartButton stages={stages} courseSlug={course.slug} />
        </div>
      </article>
    </CourseProgressProvider>
  );
}
