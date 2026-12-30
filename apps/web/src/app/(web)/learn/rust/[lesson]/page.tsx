import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lessonHref, lessonLabel, locate } from "@/components/learn/catalog";
import { rustCourse as course } from "@/components/learn/courses";
import { lessonComponents } from "@/components/learn/lesson-components";
import { LessonPage } from "@/components/learn/lesson-page";
import { getLesson, getLessons, getOutline } from "@/components/learn/lessons";
import { ProjectSoFar } from "@/components/learn/local-blocks";
import { projectBefore, PROJECTS } from "@/components/learn/project";
import { pageMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ lesson: string }> };

// Never empty: the build fails on an empty list under Cache Components, so
// keep at least one lesson visible (published, or any while the course is a draft).
export function generateStaticParams() {
  return getLessons(course).map((l) => ({ lesson: l.slug }));
}

/**
 * The summary alone is short for a search snippet; add where the lesson sits,
 * unless that runs past what results show.
 */
function lessonDescription(summary: string, label: string): string {
  const full = `${summary} ${label} of a free Rust course for Python developers.`;
  return full.length <= 160 ? full : summary;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = getLesson(course, (await params).lesson);
  const place = lesson && locate(getOutline(course), lesson.slug);
  if (!lesson || !place) return { title: "Not found" };
  return pageMetadata({
    // Lesson titles don't say Rust; the results page should.
    title: `${lesson.title} · Learn Rust`,
    description: lessonDescription(lesson.summary, lessonLabel(place.lesson)),
    path: lessonHref(course, lesson.slug),
    keywords: ["Rust", "Rust for Python developers"],
    type: "article",
    ownCard: true,
    noindex: course.status === "draft" || lesson.status === "draft",
  });
}

export default async function RustLessonPage({ params }: Props) {
  const lesson = getLesson(course, (await params).lesson);
  if (!lesson) notFound();

  // Local lessons start from the project the earlier lessons built.
  const lessons = getLessons(course);
  const project = projectBefore(lessons, lesson.slug);
  const lastChange = lessons
    .slice(
      0,
      lessons.findIndex((l) => l.slug === lesson.slug),
    )
    .findLast((l) => !l.optional && l.files.length > 0);
  const asOf =
    lastChange && locate(getOutline(course), lastChange.slug)?.lesson.number;

  return (
    <LessonPage
      course={course}
      courseName="Rust course"
      lesson={lesson}
      components={lessonComponents}
      before={
        lesson.local && project.length > 0 && asOf ? (
          <ProjectSoFar
            files={project}
            asOf={asOf}
            marker={PROJECTS.rust.marker}
          />
        ) : null
      }
    />
  );
}
