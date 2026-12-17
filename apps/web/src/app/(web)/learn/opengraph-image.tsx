import { liveCourses } from "@/components/learn/catalog";
import { courses } from "@/components/learn/courses";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "Free courses on bhimraj.com.np";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  const listed = liveCourses(courses);
  return ogImage({
    kicker: "Learn",
    title:
      listed.length === 1 ? listed[0].title : "Free courses for developers",
    footLeft: "bhimraj.com.np/learn",
    footRight: `${listed.length} ${listed.length === 1 ? "course" : "courses"} · free`,
  });
}
