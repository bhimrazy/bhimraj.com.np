/** The step a link's hash names, or null: "/learn/robotics#led" → 1. */
export function stepInUrl(url: string, steps: { id: string }[]) {
  const i = steps.findIndex((s) => new URL(url).hash === `#${s.id}`);
  return i < 0 ? null : i;
}
