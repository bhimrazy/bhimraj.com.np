/** The item whose turn it is on this visit; visit 0 gets the first. */
export function inTurn<T>(items: readonly T[], visit: number): T {
  const n = items.length;
  return items[((Math.trunc(visit) % n) + n) % n];
}

/** Tags a link to one of the owner's own sites so it can see where visits came from. */
export function withUtm(href: string, campaign: string): string {
  const url = new URL(href);
  url.searchParams.set("utm_source", "bhimraj.com.np");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}
