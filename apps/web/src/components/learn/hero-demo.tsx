import Link from "next/link";
import { lessonHref } from "./catalog";
import { DEMO_SENTENCE, tokenizeViews } from "./figures/model";
import { TokenizeDemoView } from "./figures/tokenize-demo-view";

/**
 * The course home's hero: the lesson figure's demo in a small card. The
 * note and caption stay in the lesson; a link leads there instead.
 */
export function HeroDemo({ courseSlug }: { courseSlug: string }) {
  return (
    <div className="max-w-md rounded-xl border border-site-border bg-site-card p-5">
      <p className="mb-4 font-mono text-3xs tracking-widest text-site-text-secondary uppercase">
        What you&apos;ll build
      </p>
      <TokenizeDemoView
        text={DEMO_SENTENCE}
        views={tokenizeViews(DEMO_SENTENCE)}
        note={false}
        ids={false}
      />
      <Link
        href={lessonHref({ slug: courseSlug }, "bpe-in-five-minutes")}
        className="mt-4 inline-block rounded-sm font-mono text-xs text-site-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
      >
        How BPE works →
      </Link>
    </div>
  );
}
