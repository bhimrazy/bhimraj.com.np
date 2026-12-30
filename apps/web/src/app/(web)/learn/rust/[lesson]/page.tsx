import { MDXContent } from "@content-collections/mdx/react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Comments from "@/components/blog/comments";
import { EndMark } from "@/components/blog/post-end";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import {
  courseHref,
  lessonHref,
  lessonLabel,
  locate,
} from "@/components/learn/catalog";
import { CourseOutline } from "@/components/learn/course-outline";
import { rustCourse as course } from "@/components/learn/courses";
import { LessonBar } from "@/components/learn/lesson-bar";
import { lessonComponents } from "@/components/learn/lesson-components";
import { LessonEnd, LessonHeader } from "@/components/learn/lesson-parts";
import { LessonProvider } from "@/components/learn/lesson-provider";
import { getLesson, getLessons, getOutline } from "@/components/learn/lessons";
import { ProjectSoFar } from "@/components/learn/local-blocks";
import { projectBefore } from "@/components/learn/project";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildLessonJsonLd,
} from "@/lib/structured-data";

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

export default async function LessonPage({ params }: Props) {
  const lesson = getLesson(course, (await params).lesson);
  if (!lesson) notFound();
  const stages = getOutline(course);
  const place = locate(stages, lesson.slug);
  if (!place) notFound();

  // Local lessons start from the project the earlier lessons built.
  const lessons = getLessons(course);
  const project = projectBefore(lessons, lesson.slug);
  const lastChange = lessons
    .slice(
      0,
      lessons.findIndex((l) => l.slug === lesson.slug),
    )
    .findLast((l) => !l.optional && l.files.length > 0);
  const asOf = lastChange && locate(stages, lastChange.slug)?.lesson.number;

  const outline = {
    courseSlug: course.slug,
    courseName: "Rust course",
    stages,
    current: lesson.slug,
  };

  return (
    <LessonProvider
      course={course.id}
      lesson={lesson.slug}
      items={lesson.items}
      ai={lesson.ai}
      tools={{
        markdown: lesson.markdown,
        title: lesson.title,
        rustVersion: course.rustVersion,
      }}
      next={
        place.next && {
          href: lessonHref(course, place.next.lesson.slug),
          number: place.next.lesson.number,
          title: place.next.lesson.title,
        }
      }
    >
      <main className="pt-16 pb-24">
        <JsonLd
          data={[
            buildLessonJsonLd({
              title: lesson.title,
              description: lesson.summary,
              path: lessonHref(course, lesson.slug),
              minutes: lesson.minutes,
              goals: lesson.goals,
              educationalLevel: course.level,
              course: { title: course.title, path: courseHref(course) },
            }),
            buildBreadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: course.title, path: courseHref(course) },
              { name: lesson.title, path: lessonHref(course, lesson.slug) },
            ]),
          ]}
        />
        <LessonBar
          number={place.lesson.number}
          title={lesson.title}
          index={place.index}
          total={place.total}
          outline={outline}
        />
        <Container className="px-5 pt-10 sm:px-8 sm:pt-14 xl:pt-10">
          <div className="xl:grid xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-12">
            <aside className="hidden xl:block">
              <div className="sticky top-24 -mr-3 max-h-[calc(100dvh-7rem)] [scrollbar-width:thin] overflow-y-auto overscroll-contain pr-3 pb-6">
                <CourseOutline {...outline} />
              </div>
            </aside>

            {/* Centred in the space beside the outline. One left edge: text keeps the 40rem measure, blocks take the full 46rem to the right (globals.css). The feedback launcher hides on phones while this is on the page. */}
            <article
              data-no-chat-launcher
              className="mx-auto w-full max-w-wide min-w-0"
            >
              <LessonHeader course={course} lesson={lesson} place={place} />
              <div
                data-reading
                className="article-prose lesson-prose prose max-w-none"
              >
                {lesson.local && project.length > 0 && asOf && (
                  <ProjectSoFar files={project} asOf={asOf} />
                )}
                <MDXContent code={lesson.mdx} components={lessonComponents} />
              </div>
              <EndMark className="mt-16" />
              <LessonEnd course={course} lesson={lesson} place={place} />
              <Comments className="mt-16" />
            </article>
          </div>
        </Container>
      </main>
    </LessonProvider>
  );
}
