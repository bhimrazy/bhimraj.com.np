import { getImageProps, type ImageProps } from "next/image";
import { type CoverSource, coverSources } from "@/lib/post-cover";
import type { BlogPost } from "./posts";

type Props = Omit<ImageProps, "src"> & {
  post: Pick<BlogPost, "image" | "imageDark" | "coverSize">;
};

/**
 * A post cover. Phones get the small copy saved next to it (lib/post-cover);
 * wider screens get the cover itself. Images are unoptimized site-wide, so
 * next/image makes no srcset of its own.
 *
 * A post with `imageDark` gets two pictures. The first follows the OS colour
 * scheme, which is the theme for most readers, so only its image is fetched
 * up front. The second shows the other cover, and only when the theme toggle
 * disagrees with the OS; it loads lazily, so while hidden it isn't fetched.
 */
export function PostCover({ post, ...props }: Props) {
  const width = post.coverSize?.width;
  if (!post.imageDark) {
    return (
      <Picture
        src={post.image}
        sources={coverSources(post.image, undefined, width)}
        {...props}
      />
    );
  }

  return (
    <>
      <Picture
        src={post.image}
        sources={coverSources(post.image, post.imageDark, width)}
        pictureClassName="dark:[@media(prefers-color-scheme:light)]:hidden [.light_&]:[@media(prefers-color-scheme:dark)]:hidden"
        {...props}
      />
      <Picture
        src={post.imageDark}
        sources={coverSources(post.imageDark, post.image, width)}
        pictureClassName="hidden dark:[@media(prefers-color-scheme:light)]:inline [.light_&]:[@media(prefers-color-scheme:dark)]:inline"
        {...props}
        loading="lazy"
        fetchPriority="auto"
      />
    </>
  );
}

function Picture({
  src,
  sources,
  pictureClassName,
  sizes,
  alt,
  ...props
}: Omit<ImageProps, "src"> & {
  src: string;
  sources: CoverSource[];
  pictureClassName?: string;
}) {
  const { props: img } = getImageProps({ src, sizes, alt, ...props });
  return (
    <picture className={pictureClassName}>
      {sources.map((source) => (
        <source key={source.media} {...source} sizes={sizes} />
      ))}
      <img {...img} alt={alt} />
    </picture>
  );
}
