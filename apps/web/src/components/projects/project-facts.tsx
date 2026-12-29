import type { Project } from "@/lib/types";

/**
 * A README's badge row in site type: label and value pairs as split chips.
 * Plain text instead of shields.io images, so there is no third-party request.
 */
export function ProjectFacts({ facts }: { facts: Project["facts"] }) {
  if (facts.length === 0) return null;

  return (
    <dl className="mt-6 flex flex-wrap gap-2 font-mono text-2xs">
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="flex overflow-hidden rounded-md border border-site-border"
        >
          <dt className="bg-site-bg-tertiary px-2 py-1 text-site-text-secondary">
            {label}
          </dt>
          <dd className="bg-site-card px-2 py-1 font-medium text-site-text">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
