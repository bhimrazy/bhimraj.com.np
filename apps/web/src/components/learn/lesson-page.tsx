import { MDXContent } from "@content-collections/mdx/react";
import type { Lesson } from "content-collections";
import { notFound } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import Comments from "@/components/blog/comments";
import { EndMark } from "@/components/blog/post-end";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import {
  buildBreadcrumbJsonLd,
  buildLessonJsonLd,
} from "@/lib/structured-data";
import { courseHref, lessonHref, locate } from "./catalog";
import { CourseOutline } from "./course-outline";
import type { Course } from "./courses";
import { LessonBar } from "./lesson-bar";
import { LessonEnd, LessonHeader } from "./lesson-parts";
import { LessonProvider } from "./lesson-provider";
import { getOutline } from "./lessons";

/** A lesson of any course: bar, outline, body, and where to go next. */
export function LessonPage({
  course,
  courseName,
  lesson,
  components,
  before,
}: {
  course: Course;
  /** Short name for the outline, such as "Rust course". */
  courseName: string;
  lesson: Lesson;
  /** The course's own MDX components, so no course ships another's. */
  components: ComponentProps<typeof MDXContent>["components"];
  /** Above the body, inside the prose. */
  before?: ReactNode;
}) {
  const stages = getOutline(course);
  const place = locate(stages, lesson.slug);
  if (!place) notFound();
  const outline = {
    courseSlug: course.slug,
    courseName,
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
              <div className="article-prose lesson-prose prose max-w-none">
                {before}
                <MDXContent code={lesson.mdx} components={components} />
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
