/** "0.41 s", "5.9 s": two decimals under a second, one above. Never split over two lines. */
export const seconds = (ms: number) =>
  `${(ms / 1000).toFixed(ms < 995 ? 2 : 1)}\u00a0s`;

export const count = (n: number) => n.toLocaleString("en-US");
