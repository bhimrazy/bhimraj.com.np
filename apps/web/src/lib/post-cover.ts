/** Width of the phone copy saved next to each post cover. */
export const PHONE_COVER_WIDTH = 828;

/**
 * Screens that get the phone copy: below the md breakpoint, where covers run
 * the full width of the column.
 */
export const PHONE_COVER_MEDIA = "(max-width: 767px)";

const DARK_MEDIA = "(prefers-color-scheme: dark)";

/**
 * Width to declare for the full cover in the phone srcset when its real width
 * is unknown. The value only tells the browser the full file is the bigger
 * choice, for high-density phones. CSS sets the rendered size.
 */
const FULL_COVER_WIDTH = 1920;

/**
 * The phone copy of a post cover: same folder, `<name>-828.avif`.
 * `/blog/eda/cover.png` → `/blog/eda/cover-828.avif`
 */
export function phoneCoverSrc(src: string): string {
  const slash = src.lastIndexOf("/");
  const dot = src.lastIndexOf(".");
  const base = dot > slash ? src.slice(0, dot) : src;
  return `${base}-${PHONE_COVER_WIDTH}.avif`;
}

/** The srcset for phones: the phone copy, and the full cover for dense screens. */
export function phoneCoverSrcSet(
  src: string,
  fullWidth = FULL_COVER_WIDTH,
): string {
  return `${phoneCoverSrc(src)} ${PHONE_COVER_WIDTH}w, ${src} ${fullWidth}w`;
}

export type CoverSource = { media: string; srcSet: string };

/**
 * `<source>`s for a cover's `<picture>`, first match wins; the `<img>` holds
 * `main`. With `other`, screens whose OS colour scheme is dark get `other`.
 */
export function coverSources(
  main: string,
  other?: string,
  fullWidth?: number,
): CoverSource[] {
  const phone = {
    media: PHONE_COVER_MEDIA,
    srcSet: phoneCoverSrcSet(main, fullWidth),
  };
  if (!other) return [phone];
  return [
    {
      media: `${PHONE_COVER_MEDIA} and ${DARK_MEDIA}`,
      srcSet: phoneCoverSrcSet(other, fullWidth),
    },
    { media: DARK_MEDIA, srcSet: other },
    phone,
  ];
}
