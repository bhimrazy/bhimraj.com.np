import { courseHref, courseLength } from "@/components/learn/catalog";
import { rustCourse as course } from "@/components/learn/courses";
import { getOutline } from "@/components/learn/lessons";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "A free Rust course for Python developers on bhimraj.com.np";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  // The same count as the course page's "Free · N lessons".
  const { lessons } = courseLength(getOutline(course));
  return ogImage({
    kicker: "Course · Rust for Python developers",
    title: course.title,
    footLeft: `bhimraj.com.np${courseHref(course)}`,
    footRight: `${lessons} ${lessons === 1 ? "lesson" : "lessons"} · free`,
  });
}
