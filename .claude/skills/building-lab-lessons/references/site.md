# Fitting into the site

Check each of these against the code; it changes.

- **Where:** pure models in `apps/web/src/lib/`, scene and components under `apps/web/src/components/learn/`, lesson text in `apps/web/content/courses/<course>/`. If no lab exists there yet, start from the prototype in `.research/electronics-lab/proto`, which git ignores, so it exists only on the site owner's machine.
- **Courses:** `Course` and `Stage` records, the outline, progress, quizzes, hints, JSON-LD and analytics can be reused. The Rust routes, `rustVersion`, the lesson tools and `Predict` belong to Rust.
- **One MDX component map per course**, so lab code never reaches a Rust lesson.
- **Loading:** `next/dynamic` with `ssr: false`, behind a still picture and a button. A lesson page is already 395–470 KB of script on a phone; three.js must not join it until asked for.
- **The text of the lesson is on the page without the lab**: the question, the outcomes and the reasons, for search engines, slow phones and people who can't use the scene.
- **Colours:** a canvas can't read Tailwind classes. Read the site's CSS variables, and again when the theme changes.
- **Events** go through `capture()`; reuse the course events before adding one.
- **Progress** uses the same store as the other courses. No accounts, no scores.
- **Hidden pages stay mounted.** With `cacheComponents`, leaving a lesson keeps it alive in the background; four lessons left four live WebGL contexts. Stop the lab in the `useLayoutEffect` cleanup and create a new canvas on each show.
- **Content security policy:** code-made scenes need no change. Compressed models and textures (Draco, KTX2, Meshopt) break under it.
- **Call three.js directly** from one client component. React Three Fiber adds about 88 KB brotli and a slower first frame for a scene that React has no reason to know about.
- **three.js** is pinned exactly, with its types at the same version, and tree-shaken by named imports.
