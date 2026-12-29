# bhimraj.com.np

Personal site of Bhimraj Yadav: Next.js 16 (App Router) in a Bun + Turborepo monorepo. Layout and setup: [docs/development.md](docs/development.md).

## Commands

Scripts are in the root `package.json`. Worth knowing:

- `bun run test`, not `bun test` from the root: some tests read files relative to their workspace. Tests import from `vitest`, a module built into `bun test`; the Vitest package isn't installed.
- Before a PR, run what CI runs: `bun run lint:versions`, `bun run typecheck` (`bun check` per workspace), `bun fmt --check`, `bun run lint` (`bun lint`), `bun run test`, `bun run build`.
- `bun run format` (`bun fmt`) formats code, JSON, CSS and TOML and sorts imports and Tailwind classes (Markdown and YAML are left alone). `bun run lint:fix` applies the safe lint fixes; nothing lints CSS. Both are configured in `bunfig.toml`. Silence a rule with `// eslint-disable-next-line <rule> -- <why>`.
- The pre-commit hook lints and formats staged files. If a partly staged file needs a fix, it stops and names the file: stage the rest, or put it away with `git stash --keep-index`.
- Editors: `bun lint` and `bun fmt` have no editor extension yet, so there are no inline lint hints or format-on-save, and Prettier's output differs.
- `bun run verify` runs lint, the format check and the build. `bun run knip` finds unused code; it needs a build first, for the generated `.content-collections`.
- `bun run sync` needs `GITHUB_TOKEN` for full data; `bun run sync:youtube` needs `YOUTUBE_API_KEY`.

## Code

- Server components by default; `"use client"` only for interactivity.
- One version of each dependency across workspaces, pinned exactly.
- PostHog events go through `capture()` in `apps/web/src/lib/analytics.ts`; keep the list small.
- GitHub and YouTube data are committed snapshots in `packages/*/data`. Never fetch them at build or request time; use the package accessors.
- After changing `content-collections.ts`, delete `apps/web/.content-collections` and update `apps/web/src/types/content-collections.d.ts` by hand.
- Comments: short and plain, only what the code can't say (the why, a constraint). Write them for someone new to the code; no filler.
- Organise by concern: rules and data in `lib/` (pure, tested), behaviour in a hook, components that render. Remove the old path when adding a new one; no duplicates.
- Tests cover behaviour someone would ask about: rules, limits, edge cases. Name them so the file reads like the feature's story. Skip markup snapshots, library behaviour and near-copies of an existing test.

## Styling

- Tailwind is configured in `apps/web/src/app/globals.css`; there is no `tailwind.config`.
- Use the site tokens: `bg-site-card`, `border-site-border`, `text-site-text-secondary`, and `text-site-accent-text` for accent-coloured text (`text-site-accent` only for icons and decoration). Never hardcode colours or write `text-[var(--site-accent)]`.
- shadcn/ui (`apps/web/src/components/ui`) for primitives; compose them before writing custom UI. Merge classes with `cn()`.
- Style components with utilities. Keep `globals.css` for tokens and for HTML we don't write by hand (MDX output, Shiki, giscus).
- Prefer `animate-*` utilities to inline animations; use the `style` prop only for values utilities can't express.
- Fonts: Space Grotesk (display), DM Sans (body), JetBrains Mono (mono).

## Skills

Before work in these areas, use the skill if it is installed; if not, follow its upstream guidance:

- Next.js and React: `next-best-practices`, `next-cache-components` ([vercel-labs/next-skills](https://github.com/vercel-labs/next-skills)); `vercel-react-best-practices`, `vercel-composition-patterns` ([vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)); `shadcn` for `components/ui`.
- UI: `web-design-guidelines` (vercel-labs/agent-skills), `frontend-design` ([anthropics/skills](https://github.com/anthropics/skills)), then a design critique, an accessibility check and a copy review for visible changes.
- SEO: `seo-audit` ([coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills)) for pages, metadata, structured data and the sitemap. Dates are easy to get wrong: mark up only a page's own date with `<time>`, since Google shows any `<time>` it finds as the page date, and take sitemap `lastmod` from content, never the build time.

## Pull requests

- Conventional commit titles (`feat(blog): …`, `fix(learn): …`). Squash-merge PRs.
- Fill in `.github/pull_request_template.md`, including the Preview line. For visible changes, add light and dark screenshots, plus 390px where layout changes, with `scripts/pr-screenshots.sh <pr> <images…>`. It pushes to the public repo, so nothing private.
