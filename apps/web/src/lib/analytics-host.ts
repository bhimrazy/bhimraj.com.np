import { siteConfig } from "@/config/site";

/** Local runs and preview deployments can have the keys too; keep them out. */
export function isAnalyticsHost(hostname: string): boolean {
  return hostname === new URL(siteConfig.url).hostname;
}
