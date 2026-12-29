import Image from "next/image";
import { withUtm } from "@/components/projects/link-utils";
import { ProjectCover } from "@/components/projects/project-cover";
import { focusRing } from "@/components/surface";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The README's title card, else its wide banner, else the generated art. */
export function ProjectHero({
  project,
}: {
  project: Pick<Project, "_meta" | "image" | "banner" | "liveLink">;
}) {
  if (project.image) {
    return (
      // The mat keeps the card's dark art off the light page. Empty alt:
      // the card repeats the heading and description above it.
      <figure className="my-10 rounded-xl border border-site-border bg-site-card p-1.5 sm:p-2 dark:border-white/5">
        <Image
          src={project.image}
          alt=""
          width={1600}
          height={900}
          loading="eager"
          fetchPriority="high"
          className="h-auto w-full rounded-lg"
        />
      </figure>
    );
  }

  if (project.banner) {
    return <ProjectBanner banner={project.banner} href={project.liveLink} />;
  }

  return (
    <ProjectCover
      slug={project._meta.path}
      className="my-10 rounded-xl border border-site-border dark:border-white/5"
    />
  );
}

/**
 * Banners draw their own frame, so no mat. One image per theme. Hidden on
 * phones: a 1000-wide banner's text shrinks to a few pixels there.
 */
function ProjectBanner({
  banner,
  href,
}: {
  banner: NonNullable<Project["banner"]>;
  href?: string;
}) {
  const { src, lightSrc, width, height, alt } = banner;
  const images = (
    <>
      {lightSrc && (
        <Image
          src={lightSrc}
          alt={alt}
          width={width}
          height={height}
          loading="eager"
          className="h-auto w-full dark:hidden"
        />
      )}
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="eager"
        className={cn("h-auto w-full", lightSrc && "hidden dark:block")}
      />
    </>
  );

  // The margin is on the wrapper so phones keep the gap above the text.
  return (
    <div className="my-10">
      {href ? (
        <a
          href={withUtm(href)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "hidden rounded-xl transition-opacity hover:opacity-90 sm:block",
            focusRing,
          )}
        >
          {images}
        </a>
      ) : (
        <div className="hidden sm:block">{images}</div>
      )}
    </div>
  );
}
