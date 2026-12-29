/** Resolves once the screen has been updated. For splitting work that would freeze the page. */
export const nextPaint = () =>
  new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
