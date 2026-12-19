/** First stop for keyboard users: jumps past the header to `#main`. */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only z-100 rounded-md bg-site-accent px-4 py-2 text-sm font-medium text-site-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-text"
    >
      Skip to content
    </a>
  );
}
