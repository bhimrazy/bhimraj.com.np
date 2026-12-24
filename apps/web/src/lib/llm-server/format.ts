/** "0.41 s", "5.9 s": two decimals under a second, one above. */
export const seconds = (ms: number) =>
  `${(ms / 1000).toFixed(ms < 995 ? 2 : 1)} s`;

export const count = (n: number) => n.toLocaleString("en-US");
