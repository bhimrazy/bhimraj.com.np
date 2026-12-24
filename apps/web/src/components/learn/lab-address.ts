/** `backCloses`: Back leads to the page without the lab. Kept in the history entry, so a reload doesn't lose it. */
type Entry = { backCloses?: boolean } | null;

export const backCloses = () => !!(history.state as Entry)?.backCloses;

/** The address says another lesson, with no new step for Back. */
export const renameAddress = (hash: string, closes = backCloses()) =>
  history.replaceState({ backCloses: closes } satisfies Entry, "", hash);

export const openAddress = (hash: string) =>
  history.pushState({ backCloses: true } satisfies Entry, "", hash);

export const clearAddress = () =>
  history.replaceState(null, "", location.pathname + location.search);
