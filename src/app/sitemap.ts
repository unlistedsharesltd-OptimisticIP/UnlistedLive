import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getPublishedArticles, getShares } from "@/lib/data";
import { hasPrice } from "@/lib/format";
import { sectorUrl, shareUrl } from "@/lib/urls";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url.replace(/\/$/, "");
  const [shares, articles] = await Promise.all([getShares(), getPublishedArticles()]);

  // Only indexable pages: priced shares and sectors with at least two shares (see their robots rules).
  const indexed = shares.filter((s) => hasPrice(s.indicative_price));
  const sectorCounts = new Map<string, { n: number; updated: string }>();
  for (const s of shares) {
    const c = sectorCounts.get(s.sector);
    sectorCounts.set(s.sector, { n: (c?.n ?? 0) + 1, updated: c && c.updated > s.updated_at ? c.updated : s.updated_at });
  }
  const staticPages = ["", "/shares", "/sell-esop", "/channel-partner", "/knowledge-centre", "/about", "/contact", "/disclaimer", "/privacy-policy"];

  return [
    ...staticPages.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...indexed.map((s) => ({ url: base + shareUrl(s.slug), lastModified: s.updated_at, changeFrequency: "daily" as const, priority: 0.8 })),
    ...[...sectorCounts]
      .filter(([, c]) => c.n >= 2)
      .map(([sector, c]) => ({ url: base + sectorUrl(sector), lastModified: c.updated, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...articles.map((a) => ({ url: `${base}/knowledge-centre/${a.slug}`, lastModified: a.updated_at, priority: 0.6 })),
  ];
}
