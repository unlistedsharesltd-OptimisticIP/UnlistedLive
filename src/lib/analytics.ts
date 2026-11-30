import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type ViewRow = {
  created_at: string;
  path: string;
  visitor_id: string;
  source: string | null;
  referrer_host: string | null;
  country: string | null;
  device: string | null;
};

export type Ranked = { label: string; count: number }[];

/** Views per page path; visitors are counted once per day per browser. */
export type PageStat = { path: string; views: number; visitors: number; viewsToday: number };

export type TrafficSummary = {
  days: number;
  visitors: number; // sum of daily unique visitors
  pageViews: number;
  visitorsToday: number;
  pageViewsToday: number;
  daily: { day: string; label: string; visitors: number; views: number }[];
  pages: Ranked;
  pageStats: PageStat[];
  sources: Ranked;
  countries: Ranked;
  devices: Ranked;
};

const PAGE = 1000; // Supabase's default max rows per request
const MAX_ROWS = 100_000;

/** IST calendar day, e.g. "2026-11-30". */
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function rank(values: string[], limit = 6): Ranked {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

export async function getTrafficSummary(supabase: SupabaseClient, days = 30): Promise<TrafficSummary> {
  // A day of slack; rows are bucketed by IST calendar day below.
  const since = new Date(Date.now() - days * 86_400_000);

  const rows: ViewRow[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase
      .from("page_views")
      .select("created_at, path, visitor_id, source, referrer_host, country, device")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as ViewRow[]));
    if (!data || data.length < PAGE) break;
  }

  // Daily buckets (IST), including days with no traffic.
  const buckets = new Map<string, { views: number; ids: Set<string> }>();
  for (let i = days - 1; i >= 0; i--) {
    buckets.set(istDay(new Date(Date.now() - i * 86_400_000)), { views: 0, ids: new Set() });
  }
  for (const r of rows) {
    const b = buckets.get(istDay(new Date(r.created_at)));
    if (!b) continue;
    b.views++;
    b.ids.add(r.visitor_id);
  }

  const daily = [...buckets.entries()].map(([day, b]) => ({
    day,
    label: new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    visitors: b.ids.size,
    views: b.views,
  }));
  const today = daily[daily.length - 1];

  // Every page, most viewed first.
  const perPage = new Map<string, { views: number; ids: Set<string>; viewsToday: number }>();
  for (const r of rows) {
    const p = perPage.get(r.path) ?? { views: 0, ids: new Set<string>(), viewsToday: 0 };
    p.views++;
    p.ids.add(`${istDay(new Date(r.created_at))}:${r.visitor_id}`);
    if (today && istDay(new Date(r.created_at)) === today.day) p.viewsToday++;
    perPage.set(r.path, p);
  }
  const pageStats: PageStat[] = [...perPage.entries()]
    .map(([path, p]) => ({ path, views: p.views, visitors: p.ids.size, viewsToday: p.viewsToday }))
    .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path));

  return {
    days,
    visitors: daily.reduce((n, d) => n + d.visitors, 0),
    pageViews: rows.length,
    visitorsToday: today?.visitors ?? 0,
    pageViewsToday: today?.views ?? 0,
    daily,
    pages: rank(rows.map((r) => r.path)),
    pageStats,
    sources: rank(rows.map((r) => r.source || r.referrer_host || "Direct")),
    countries: rank(rows.map((r) => (r.country ? countryName(r.country) : "Unknown"))),
    devices: rank(rows.map((r) => r.device ?? "unknown")),
  };
}
