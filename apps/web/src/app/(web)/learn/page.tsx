import { ArrowRightIcon } from "@radix-ui/react-icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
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
import { LabPreview } from "@/components/learn/lab-preview";
import { type Lab, labs } from "@/components/learn/labs";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { getOutline } from "@/components/learn/lessons";
import { focusRing, surface } from "@/components/surface";
import { buttonVariants } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Free courses where you make something that works, one small step at a time. No account: your progress stays on your device.";

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: "Learn",
    description: DESCRIPTION,
    path: "/learn",
    ownCard: true,
  });
}

/** Lists what is live. A 404 while everything is a draft, so nothing leaks. */
export default function LearnPage() {
  const listed = [liveCourses(courses), liveCourses(labs)] as const;
  if (listed.flat().length === 0) notFound();

  return (
    <main className="pb-24">
      <Container className="px-5 pt-28 sm:px-8 sm:pt-32">
        <header className="max-w-2xl">
          <p className={cn(kicker, "text-site-accent-text")}>Learn</p>
          <h1 className="mt-3 font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
            Learn by building
          </h1>
          <p className="mt-5 leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
            {DESCRIPTION}
          </p>
        </header>
        <ul className="mt-12 grid gap-6">
          {listed[0].map((course) => (
            <li key={course.id}>
              <CourseCard course={course} />
            </li>
          ))}
          {listed[1].map((lab) => (
            <li key={lab.id}>
              <LabCard lab={lab} />
            </li>
          ))}
        </ul>
      </Container>
    </main>
  );
}

/** What it is and where to start on the left; what's inside on the right. */
function Card({
  of,
  kind,
  start,
  children,
}: {
  of: Pick<Course, "id" | "slug" | "title" | "promise">;
  kind: string;
  start: ReactNode;
  children: ReactNode;
}) {
  return (
    <article
      aria-labelledby={`learn-${of.slug}`}
      className={cn(surface, "grid lg:grid-cols-2")}
    >
      <div className="flex flex-col items-start p-5 sm:p-8">
        <p className={cn(kicker, "text-site-text-tertiary")}>{kind}</p>
        <h2
          id={`learn-${of.slug}`}
          className="mt-3 font-display text-2xl font-semibold tracking-tight text-balance text-site-text sm:text-3xl"
        >
          <Link
            href={courseHref(of)}
            className={cn(
              "rounded-sm transition-colors hover:text-site-accent-text",
              focusRing,
            )}
          >
            {of.title}
          </Link>
        </h2>
        <p className="mt-3 max-w-measure leading-relaxed text-pretty text-site-text-secondary">
          {of.promise}
        </p>
        <div className="mt-6 space-y-3 lg:mt-auto lg:pt-8">{start}</div>
      </div>
      {children}
    </article>
  );
}

function CourseCard({ course }: { course: Course }) {
  const stages = getOutline(course);
  const written = stages.filter((s) => !s.planned);
  const planned = stages.filter((s) => s.planned && !s.writing && !s.optional);
  return (
    <CourseProgressProvider course={course.id}>
      <Card
        of={course}
        kind={`Course · ${course.level}`}
        start={
          <>
            <CourseProgressLine stages={stages} />
            <StartButton stages={stages} courseSlug={course.slug} />
          </>
        }
      >
        <div className="border-t border-site-border p-5 sm:p-8 lg:border-t-0 lg:border-l dark:border-white/8">
          <ol className="space-y-2 text-sm">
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
            <p className="mt-3 ml-7 text-sm leading-relaxed text-pretty text-site-text-tertiary">
              Planned next: {planned.map((s) => s.title).join(" → ")}
            </p>
          )}
        </div>
      </Card>
    </CourseProgressProvider>
  );
}

function LabCard({ lab }: { lab: Lab }) {
  return (
    <Card
      of={lab}
      kind="Virtual lab · Beginner"
      start={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <Link
            href={courseHref(lab)}
            className={cn(
              buttonVariants({ variant: "accent" }),
              "h-12 px-6 text-base sm:min-w-56",
            )}
          >
            Start building
            <ArrowRightIcon aria-hidden />
          </Link>
          <p className="font-mono text-xs text-site-text-tertiary">
            Free · about {lab.minutes} minutes
          </p>
        </div>
      }
    >
      <LabPreview className="aspect-video max-lg:order-first lg:aspect-auto lg:min-h-80" />
    </Card>
  );
}
