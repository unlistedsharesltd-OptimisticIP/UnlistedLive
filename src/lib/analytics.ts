import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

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

/** IST calendar day, e.g. "2026-11-30". */
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

type DbSummary = {
  daily: { day: string; views: number; visitors: number }[];
  pages: PageStat[];
  sources: Ranked;
  countries: { label: string | null; count: number }[];
  devices: Ranked;
};

/** Totals come from the traffic_summary() database function (see supabase/schema.sql). */
export async function getTrafficSummary(supabase: SupabaseClient, days = 30): Promise<TrafficSummary> {
  const { data, error } = await supabase.rpc("traffic_summary", { p_days: days });
  if (error) throw error;
  const db = data as DbSummary;

  // Daily buckets (IST), including days with no traffic.
  const byDay = new Map(db.daily.map((d) => [d.day, d]));
  const daily = Array.from({ length: days }, (_, i) => {
    const day = istDay(new Date(Date.now() - (days - 1 - i) * 86_400_000));
    return {
      day,
      label: new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      visitors: byDay.get(day)?.visitors ?? 0,
      views: byDay.get(day)?.views ?? 0,
    };
  });
  const today = daily[daily.length - 1];

  return {
    days,
    visitors: daily.reduce((n, d) => n + d.visitors, 0),
    pageViews: db.daily.reduce((n, d) => n + d.views, 0),
    visitorsToday: today.visitors,
    pageViewsToday: today.views,
    daily,
    pages: db.pages.slice(0, 6).map((p) => ({ label: p.path, count: p.views })),
    pageStats: db.pages,
    sources: db.sources,
    countries: db.countries.map((c) => ({ label: c.label ? countryName(c.label) : "Unknown", count: c.count })),
    devices: db.devices,
  };
}
