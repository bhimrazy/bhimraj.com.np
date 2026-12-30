import { lab } from "@/components/learn/robotics";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "A free virtual robotics lab on bhimraj.com.np";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({
    kicker: "Virtual lab · No kit needed",
    title: lab.title,
    footLeft: `bhimraj.com.np${lab.path}`,
    footRight: `${lab.steps.length} lessons · free`,
  });
}
