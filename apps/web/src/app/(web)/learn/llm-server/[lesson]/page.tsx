import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lessonHref } from "@/components/learn/catalog";
import { llmServerCourse as course } from "@/components/learn/courses";
import { LessonPage } from "@/components/learn/lesson-page";
import { getLesson, getLessons } from "@/components/learn/lessons";
import { llmServerComponents } from "@/components/learn/llm-server/components";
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
  return (
    <LessonPage
      course={course}
      courseName="LLM server course"
      lesson={lesson}
      components={llmServerComponents}
    />
  );
}
