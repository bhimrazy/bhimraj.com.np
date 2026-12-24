import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lessonHref, locate } from "@/components/learn/catalog";
import { llmServerCourse as course } from "@/components/learn/courses";
import { LessonPage } from "@/components/learn/lesson-page";
import { getLesson, getLessons, getOutline } from "@/components/learn/lessons";
import { llmServerComponents } from "@/components/learn/llm-server/components";
import { ProjectSoFar } from "@/components/learn/local-blocks";
import { projectBefore, PROJECTS } from "@/components/learn/project";
import { pageMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ lesson: string }> };

// Never empty: the build fails on an empty list under Cache Components.
export function generateStaticParams() {
  return getLessons(course).map((l) => ({ lesson: l.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = getLesson(course, (await params).lesson);
  if (!lesson) return { title: "Not found" };
  return pageMetadata({
    title: `${lesson.title} · ${course.title}`,
    description: lesson.summary,
    path: lessonHref(course, lesson.slug),
    keywords: ["LLM inference", "LLM serving"],
    type: "article",
    noindex: course.status === "draft" || lesson.status === "draft",
  });
}

export default async function LlmServerLessonPage({ params }: Props) {
  const lesson = getLesson(course, (await params).lesson);
  if (!lesson) notFound();

  // From stage 2 on, lessons start from the project the earlier ones built.
  const lessons = getLessons(course);
  const project = projectBefore(lessons, lesson.slug);
  const lastChange = lessons
    .slice(
      0,
      lessons.findIndex((l) => l.slug === lesson.slug),
    )
    .findLast((l) => l.files.length > 0);
  const asOf =
    lastChange && locate(getOutline(course), lastChange.slug)?.lesson.number;

  return (
    <LessonPage
      course={course}
      courseName="LLM server course"
      lesson={lesson}
      components={llmServerComponents}
      before={
        lesson.local && project.length > 0 && asOf ? (
          <ProjectSoFar
            files={project}
            asOf={asOf}
            marker={PROJECTS["llm-server"].marker}
          />
        ) : null
      }
    />
  );
}
