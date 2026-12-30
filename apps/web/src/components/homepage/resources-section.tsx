import { Container } from "@/components/container";
import { liveCourses } from "@/components/learn/catalog";
import { courses } from "@/components/learn/courses";
import { lab } from "@/components/learn/robotics";
import { getPaths } from "@/components/resources/resources";
import { SectionHeading } from "@/components/section-heading";
import { ColumnTitle } from "./column-title";
import { CourseCard, LabCard } from "./course-card";
import { PathRows } from "./path-rows";

/**
 * Three shared rows (text, lessons, action), so cards side by side line up. A
 * row gap would also open around the hidden lessons, so the space is a margin.
 */
const OWN_ITEM = "row-span-3 mb-4 grid grid-rows-subgrid lg:mb-5";

/**
 * A teaser for /resources built only from his live courses, the lab and the paths,
 * so it needs no upkeep and can't go stale. Renders nothing if both are empty.
 */
export default function ResourcesSection({ index }: { index: string }) {
  const own = liveCourses(courses);
  const paths = getPaths();
  if (own.length === 0 && paths.length === 0) return null;

  return (
    <section id="resources" className="scroll-mt-2 py-20 sm:py-24">
      <Container className="px-4 sm:px-8">
        <SectionHeading
          index={index}
          eyebrow="Learning"
          title="Courses and resources"
          description="My own courses, then the courses, books and talks I'd point a friend to."
          action={{ href: "/resources", label: "Browse all resources" }}
        />
        <ul className="grid grid-cols-1 gap-x-4 md:grid-cols-2 lg:gap-x-5">
          {own.map((course) => (
            <li key={course.id} className={OWN_ITEM}>
              <CourseCard course={course} />
            </li>
          ))}
          {lab.status === "live" && (
            <li className={OWN_ITEM}>
              <LabCard />
            </li>
          )}
        </ul>
        {paths.length > 0 && (
          <div className="mt-6">
            <ColumnTitle title="Learning paths" />
            <PathRows paths={paths} />
          </div>
        )}
      </Container>
    </section>
  );
}
