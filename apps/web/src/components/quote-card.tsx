import { surface } from "@/components/surface";
import { cn } from "@/lib/utils";

export type Quote = {
  text: string;
  author: string;
  role: string;
  context?: string;
  href?: string;
};

export function QuoteCard({
  quote,
  className,
}: {
  quote: Quote;
  className?: string;
}) {
  return (
    <figure className={cn(surface, "p-6", className)}>
      <blockquote>
        <p className="text-[15px] leading-relaxed text-site-text">
          &ldquo;{quote.text}&rdquo;
        </p>
      </blockquote>
      <QuoteCaption quote={quote} className="mt-4" />
    </figure>
  );
}

export function QuoteCaption({
  quote,
  className,
}: {
  quote: Quote;
  className?: string;
}) {
  return (
    <figcaption className={cn("relative", className)}>
      <span className="block text-sm font-medium text-site-text">
        {quote.author}
        <span className="font-normal text-site-text-secondary">
          {" "}
          · {quote.role}
        </span>
      </span>
      {quote.context && quote.href ? (
        <a
          href={quote.href}
          {...(!quote.href.startsWith("/") && {
            target: "_blank",
            rel: "noopener noreferrer",
          })}
          className="mt-0.5 inline-block rounded-sm font-mono text-[11px] text-site-text-secondary transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
        >
          {quote.context}&nbsp;
          <span aria-hidden>{quote.href.startsWith("/") ? "→" : "↗"}</span>
        </a>
      ) : (
        quote.context && (
          <span className="mt-0.5 block font-mono text-[11px] text-site-text-secondary">
            {quote.context}
          </span>
        )
      )}
    </figcaption>
  );
}
