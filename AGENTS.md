# bhimraj.com.np

Personal site of Bhimraj Yadav: Next.js 16 (App Router) in a Bun + Turborepo monorepo. Layout and setup: [docs/development.md](docs/development.md).

## Commands

Scripts are in the root `package.json`. Worth knowing:

- `bun run test`, not `bun test` (that is Bun's own runner).
- Before a PR, run what CI runs: `bun run lint:versions`, `bun run typecheck` (`bun check` per workspace), `bun fmt --check`, `bun run biome ci .` (lint and import order), `bun run test`, `bun run build`.
- `bun run format` (`bun fmt`) formats code, JSON, CSS and TOML and sorts Tailwind classes (config in `bunfig.toml`; Markdown and YAML are left alone). The pre-commit hook runs it on staged files. Editors: keep the Biome extension for lint and imports; there is no format-on-save for `bun fmt` yet, and Prettier's output differs. `bun run biome check --write .` fixes lint and import order. `bun run verify` runs lint, the format check and the build. `bun run knip` finds unused code; it needs a build first, for the generated `.content-collections`.
- `bun run sync` needs `GITHUB_TOKEN` for full data; `bun run sync:youtube` needs `YOUTUBE_API_KEY`.

## Code

- Server components by default; `"use client"` only for interactivity.
- One version of each dependency across workspaces, pinned exactly.
- PostHog events go through `capture()` in `apps/web/src/lib/analytics.ts`; keep the list small.
- GitHub and YouTube data are committed snapshots in `packages/*/data`. Never fetch them at build or request time; use the package accessors.
- After changing `content-collections.ts`, delete `apps/web/.content-collections` and update `apps/web/src/types/content-collections.d.ts` by hand.
- Comments: short and plain, only what the code can't say (the why, a constraint). Write them for someone new to the code; no filler.

## Styling

- Tailwind is configured in `apps/web/src/app/globals.css`; there is no `tailwind.config`.
- Use the site tokens: `bg-site-card`, `border-site-border`, `text-site-text-secondary`, and `text-site-accent-text` for accent-coloured text (`text-site-accent` only for icons and decoration). Never hardcode colours or write `text-[var(--site-accent)]`.
- shadcn/ui (`apps/web/src/components/ui`) for primitives; compose them before writing custom UI. Merge classes with `cn()`.
- Style components with utilities. Keep `globals.css` for tokens and for HTML we don't write by hand (MDX output, Shiki, giscus).
- Prefer `animate-*` utilities to inline animations; use the `style` prop only for values utilities can't express.
- Fonts: Space Grotesk (display), DM Sans (body), JetBrains Mono (mono).

## Pull requests

- Conventional commit titles (`feat(blog): …`, `fix(learn): …`). Squash-merge PRs.
- Fill in `.github/pull_request_template.md`, including the Preview line. For visible changes, add light and dark screenshots, plus 390px where layout changes, with `scripts/pr-screenshots.sh <pr> <images…>`. It pushes to the public repo, so nothing private.
