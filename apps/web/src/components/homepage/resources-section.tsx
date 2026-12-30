import { Container } from "@/components/container";
import { liveCourses } from "@/components/learn/catalog";
import { courses } from "@/components/learn/courses";
import { lab } from "@/components/learn/robotics";
import { PathCard } from "@/components/resources/path-card";
import { getPaths } from "@/components/resources/resources";
import { SectionHeading } from "@/components/section-heading";
import { cn } from "@/lib/utils";
import { CourseCard, LabCard } from "./course-card";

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
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
          {own.map((course) => (
            <li key={course.id} className="md:col-span-2">
              <CourseCard course={course} />
            </li>
          ))}
          {lab.status === "live" && (
            <li className="md:col-span-2">
              <LabCard />
            </li>
          )}
          {paths.map((path, i) => (
            // With an odd count, the last card fills its row.
            <li
              key={path.slug}
              className={cn(
                paths.length % 2 === 1 &&
                  i === paths.length - 1 &&
                  "md:col-span-2",
              )}
            >
              <PathCard path={path} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
