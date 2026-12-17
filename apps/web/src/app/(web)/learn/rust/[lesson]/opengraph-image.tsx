import { notFound } from "next/navigation";
import { courseHref, lessonLabel, locate } from "@/components/learn/catalog";
import { rustCourse as course } from "@/components/learn/courses";
import { getLessons, getOutline } from "@/components/learn/lessons";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "A lesson of the Rust course on bhimraj.com.np";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

// The same lessons as the page, so every lesson has its card.
export function generateStaticParams() {
  return getLessons(course).map((l) => ({ lesson: l.slug }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ lesson: string }>;
}) {
  const place = locate(getOutline(course), (await params).lesson);
  if (!place) notFound();
  return ogImage({
    kicker: `Rust course · ${lessonLabel(place.lesson)}`,
    title: place.lesson.title,
    footLeft: `bhimraj.com.np${courseHref(course)}`,
    // The primer sits before stage 1, not in it.
    footRight: place.lesson.primer
      ? "Optional · read before stage 1"
      : `Stage ${place.stage.n} · ${place.stage.title}`,
  });
}
