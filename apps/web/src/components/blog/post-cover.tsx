import { getImageProps, type ImageProps } from "next/image";
import { PHONE_COVER_MEDIA, phoneCoverSrcSet } from "@/lib/post-cover";

type Props = Omit<ImageProps, "src"> & { src: string };

/**
 * A post cover. Phones get the small copy saved next to it (lib/post-cover);
 * wider screens get the cover itself. Images are unoptimized site-wide, so
 * next/image makes no srcset of its own.
 */
export function PostCover({ src, sizes, alt, ...props }: Props) {
  const { props: img } = getImageProps({ src, sizes, alt, ...props });
  return (
    <picture>
      <source
        media={PHONE_COVER_MEDIA}
        srcSet={phoneCoverSrcSet(src)}
        sizes={sizes}
      />
      <img {...img} alt={alt} />
    </picture>
  );
}
