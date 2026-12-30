# MDX figures

Blog posts (`src/content/blog/*.mdx`) are compiled with `@content-collections/mdx`
and rendered by `<MDXContent>` in `app/(web)/blog/[slug]/page.tsx`. Components in
`mdx-components.tsx` can be used by name inside a post, no imports needed.

## The bar for a figure

- Only where watching or poking beats prose; one idea, at most one or two controls.
- Derived from the post's real code or text: compute values, don't hand-type them.
- The server-rendered frame is meaningful (final or representative state, narration
  visible), so RSS, link previews, no-JS and reduced motion still get the point.
- Quiet: `<Figure>` frame, thin strokes, mono labels, amber only for the active thing,
  colors from `--site-*` tokens. Prefer animating `transform`/`opacity`; transitions on
  SVG geometry are fine for a diagram of a dozen shapes. CSS transitions or rAF, no
  motion library.
- `prefers-reduced-motion`: no autoplay, instant changes, controls still work. Pause
  offscreen and in hidden tabs. Anything that moves on its own for more than 5s has
  a pause button (WCAG 2.2.2).
- Accessible: real buttons with labels, keyboard operable, `<title>` on SVGs,
  `aria-live="polite"` narration.

## Primitives

```mdx
<Figure label="Short title" caption="What the reader should notice.">
  <MyFigure />
</Figure>
```

- `figure.tsx`: `Figure` (frame, label, caption; captions are numbered "Fig. N" by
  the article CSS) and `Narration` (one live sentence under a figure).
- `controls.tsx`: `ControlBar`, `PlayButton`, `Segmented` (on shadcn `Button` and
  `ToggleGroup`); sliders use shadcn `Slider` (`components/ui/slider.tsx`).
- `hooks.ts`: `usePlayback` (autoplay once in view unless reduced motion; runs
  only on screen in a visible tab), `useTimeline` (rAF clock that starts at the
  end so SSR shows the finished picture), `usePrefersReducedMotion`.
- `code-walkthrough.tsx`: step through one code block, highlighting lines per
  step. A step whose `lines` fall outside the code fails the build.

~~~mdx
<CodeWalkthrough caption="…">

```python
…
```

<Step lines="2-3" title="Encode" aside={<UNetTrace at="input enc-0" />}>
Prose for this step.
</Step>

</CodeWalkthrough>
~~~

## Code blocks (every post and project)

`shiki-transformers.ts` adds ```` ```py title="unet.py" ```` (filename bar) and
```` ```py {1,4-6} ```` (highlight lines). Add more `@shikijs/transformers`
notations when a post needs them, not before.

## Post-specific figures

- `unet/`: `UNetExplorer`, `UNetTrace`, `Shape` for the UNet post; shapes come from
  `unet-shapes.ts`, which mirrors the post's PyTorch code (tested).
- `events/`: `RequestVsEvent` (timelines in `request-flow.ts`) for the
  event-driven architecture post.
- `security/`: `AttackPath` (laptop to production with real incidents, one
  station per chapter), `BlastRadius`, `KeyTheft`, `EnvOnDisk`, `CveByYear`, `CooldownWindow`,
  `TagVsSha` and `LethalTrifecta` for the developer security post (data and
  sources in `field-guide-data.ts`). Static figures built from `kit.tsx` (icons,
  `Card`, `StepBadge`, `Flow`, `Note`):
  - `CompromiseChain`: the March and May 2026 chains, hop by hop.
  - `RuleMap`: the guide's rule, its three habits and their fixes (`guide-data.ts`).
  - `NetworkFilter`: a per-app connection prompt with one unknown program.
  - `SecretsLadder`: five ways to store secrets, simplest to safest.
  - `SecretsManagers`: self-hosted, hosted and in-repo managers with their trade-offs.
  - `OffboardingMatrix` (interactive): who can read which environment, and what
    to rotate when Sam leaves (`toRotate`).
  - `AgentRules`: a starter safety section for `AGENTS.md`.
  - `WorkflowPermissions`: `write-all` vs no permissions plus one grant per job.
  - `ProdGate`: review, protected `main` and a production environment.
  - `OidcVsToken`: a stored CI token vs a per-job OIDC token.
  - `TanStackSequence`: the May 2026 cache-poisoning steps.
  - `PostQuantum`: what is done, what to check, what comes later.
  - `LeakResponse`: the order of steps after a secret leaks.

  The guide's own blocks live in `guide.tsx`, driven by `guide-data.ts` (chapters,
  fixes and their levels; a test keeps it in step with the post's headings):
  `Level` (a pill above a fix's H3, outside the heading so ids stay plain),
  `UseThisGuide`, `ChapterStart` (chapter N of 6, a `PathStrip`, the opening
  incident and the chapter's Start here fixes) and `TryIt` (three first steps;
  `next` for the closing version).

After changing `content-collections.ts` or the Shiki transformers, delete
`apps/web/.content-collections`: its cache is keyed by content, not config.
