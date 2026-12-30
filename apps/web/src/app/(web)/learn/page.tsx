import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Container } from "@/components/container";
import { courseHref, liveCourses } from "@/components/learn/catalog";
import { kicker } from "@/components/learn/chrome";
import {
  CourseProgressLine,
  StartButton,
} from "@/components/learn/course-home-client";
import { type Course, courses, rustCourse } from "@/components/learn/courses";
import { LabPreview } from "@/components/learn/lab-preview";
import { LabStart } from "@/components/learn/lab-progress";
import { type Lab, labs } from "@/components/learn/labs";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { getOutline } from "@/components/learn/lessons";
import { TokenPreview } from "@/components/learn/token-preview";
import { focusRing, surface } from "@/components/surface";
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
        <ul className="mt-10 grid gap-6 md:mt-12 md:grid-cols-2">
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
        <p className="mt-10 text-sm text-site-text-secondary">
          Want courses and books by other people? See the{" "}
          <Link
            href="/resources"
            className={cn(
              "rounded-sm font-medium text-site-accent-text transition-colors hover:text-site-text",
              focusRing,
            )}
          >
            resources I learn from
          </Link>
          .
        </p>
      </Container>
    </main>
  );
}

/** A picture, what it is, and where to start. */
function Card({
  of,
  kind,
  picture,
  start,
}: {
  of: Pick<Course, "id" | "slug" | "title" | "promise">;
  kind: string;
  picture: ReactNode;
  start: ReactNode;
}) {
  return (
    <article
      aria-labelledby={`learn-${of.slug}`}
      className={cn(surface, "flex h-full flex-col")}
    >
      {picture}
      <div className="flex flex-1 flex-col items-start p-5 lg:p-8">
        <p className={cn(kicker, "text-site-text-tertiary")}>{kind}</p>
        <h2
          id={`learn-${of.slug}`}
          className="mt-3 font-display text-2xl font-semibold tracking-tight text-balance text-site-text lg:text-3xl"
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
        <div className="mt-auto space-y-3 pt-6 lg:pt-8">{start}</div>
      </div>
    </article>
  );
}

/** By course. Left out on phones, so the second course shows without scrolling. */
const PICTURES: Record<string, ReactNode> = {
  [rustCourse.id]: <TokenPreview className="aspect-2/1 max-md:hidden" />,
};

function CourseCard({ course }: { course: Course }) {
  const stages = getOutline(course);
  return (
    <CourseProgressProvider course={course.id}>
      <Card
        of={course}
        kind={`Course · ${course.level}`}
        picture={PICTURES[course.id]}
        start={
          <>
            <CourseProgressLine stages={stages} />
            <StartButton stages={stages} courseSlug={course.slug} />
          </>
        }
      />
    </CourseProgressProvider>
  );
}

function LabCard({ lab }: { lab: Lab }) {
  return (
    <CourseProgressProvider course={lab.id}>
      <Card
        of={lab}
        kind="Virtual lab · Beginner"
        picture={<LabPreview href={courseHref(lab)} className="aspect-2/1" />}
        start={
          <LabStart
            href={courseHref(lab)}
            ids={lab.lessons}
            minutes={lab.minutes}
          />
        }
      />
    </CourseProgressProvider>
  );
}
