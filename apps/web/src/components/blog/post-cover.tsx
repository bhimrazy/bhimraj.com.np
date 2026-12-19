import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";
import type { BlogPost } from "./posts";

type PostCoverProps = Omit<ImageProps, "src"> & {
  post: Pick<BlogPost, "image" | "imageDark">;
};

/** A post's cover image, with its dark version when the post has one. */
export default function PostCover({
  post,
  className,
  ...props
}: PostCoverProps) {
  if (!post.imageDark) {
    return <Image src={post.image} {...props} className={className} />;
  }

  // The theme is a class on <html> (next-themes), so a <picture> media query
  // can't follow the toggle; render both and let `dark:` pick one.
  return (
    <>
      <Image
        src={post.image}
        {...props}
        className={cn(className, "dark:hidden")}
      />
      <Image
        src={post.imageDark}
        {...props}
        className={cn(className, "hidden dark:block")}
      />
    </>
  );
}
