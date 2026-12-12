import Link from "next/link";
import { requireAdminPage } from "@/lib/supabase/server";
import { getTrafficSummary, type Ranked } from "@/lib/analytics";
import { TrafficChart } from "@/components/admin/TrafficChart";
import type { Lead } from "@/lib/types";
import { shareUrl } from "@/lib/urls";

type Client = Awaited<ReturnType<typeof requireAdminPage>>;

async function getCounts(supabase: Client) {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  return Promise.all([
    supabase.from("shares").select("*", { count: "exact", head: true }),
    supabase.from("articles").select("*", { count: "exact", head: true }),
    supabase.from("leads").select("*", { count: "exact", head: true }),
    supabase.from("leads").select("*", { count: "exact", head: true }).gte("created_at", since),
  ]);
}

const TYPE_LABEL: Record<Lead["enquiry_type"], string> = {
  share_enquiry: "Share enquiry",
  sell_esop: "Sell ESOP",
  contact: "Contact",
};

const fmt = (n: number) => n.toLocaleString("en-IN");

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/shares": "Shares directory",
  "/sell-esop": "Sell ESOP",
  "/knowledge-centre": "Knowledge Centre",
  "/about": "About",
  "/contact": "Contact",
  "/disclaimer": "Disclaimer",
  "/privacy-policy": "Privacy policy",
};

function RankedList({ title, items, empty }: { title: string; items: Ranked; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="card p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate">{i.label}</span>
                <span className="font-semibold tabular-nums">{fmt(i.count)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-background">
                <div className="h-1.5 rounded-full bg-brand/70" style={{ width: `${(i.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export const instant = false; // admin data is per-request; see lib/supabase/server.ts

export default async function AdminDashboard() {
  const supabase = await requireAdminPage();
  const [[shares, articles, leads, recentLeads], traffic, latest, shareNames, articleNames] = await Promise.all([
    getCounts(supabase),
    getTrafficSummary(supabase, 30),
    supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(5),
    supabase.from("shares").select("slug, name"),
    supabase.from("articles").select("slug, title"),
  ]);
  const latestLeads = (latest.data ?? []) as Lead[];

  // Readable names for page paths (share and article pages by their slug).
  const names = new Map<string, string>(Object.entries(PAGE_NAMES));
  for (const s of (shareNames.data ?? []) as { slug: string; name: string }[]) {
    names.set(`/shares/${s.slug}`, s.name); // views recorded before the URL change
    names.set(shareUrl(s.slug), s.name);
  }
  for (const a of (articleNames.data ?? []) as { slug: string; title: string }[]) names.set(`/knowledge-centre/${a.slug}`, a.title);

  const tiles = [
    { label: "Visitors (30 days)", value: traffic.visitors, href: "#traffic" },
    { label: "Page views (30 days)", value: traffic.pageViews, href: "#traffic" },
    { label: "Visitors today", value: traffic.visitorsToday, href: "#traffic" },
    { label: "Enquiries (7 days)", value: recentLeads.count ?? 0, href: "/admin/leads" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/prices" className="btn-primary">Update prices</Link>
          <Link href="/admin/shares/new" className="btn-outline">+ New share</Link>
          <Link href="/admin/articles/new" className="btn-outline">+ New article</Link>
          <Link href="/admin/exhibition-kit" className="btn-outline">Exhibition QR</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="card p-5 hover:shadow-md">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-brand">{fmt(t.value)}</p>
          </Link>
        ))}
      </div>

      <section id="traffic" className="card p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Site traffic — last {traffic.days} days</h2>
          <p className="text-xs text-muted">
            Today: {fmt(traffic.visitorsToday)} visitors · {fmt(traffic.pageViewsToday)} page views (IST)
          </p>
        </div>
        <TrafficChart data={traffic.daily} />
        <p className="mt-3 text-xs text-muted">
          Cookie-free: a visitor is counted once per day per browser. Admin pages and bots are excluded.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <RankedList title="Top pages" items={traffic.pages} empty="No page views yet." />
        <RankedList title="Traffic sources" items={traffic.sources} empty="No page views yet." />
        <RankedList title="Countries" items={traffic.countries} empty="No page views yet." />
        <RankedList title="Devices" items={traffic.devices} empty="No page views yet." />
      </div>

      <section id="page-views" className="card p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Views by page — last {traffic.days} days</h2>
          <p className="text-xs text-muted">{fmt(traffic.pageStats.length)} pages viewed · most viewed first</p>
        </div>
        {traffic.pageStats.length === 0 ? (
          <p className="text-sm text-muted">No page views yet.</p>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-surface text-muted">
                <tr>
                  <th className="pb-2 font-medium">Page</th>
                  <th className="pb-2 text-right font-medium">Views</th>
                  <th className="pb-2 text-right font-medium">Visitors</th>
                  <th className="pb-2 text-right font-medium">Views today</th>
                </tr>
              </thead>
              <tbody>
                {traffic.pageStats.map((p) => (
                  <tr key={p.path} className="border-t border-border">
                    <td className="py-2 pr-3">
                      <a href={p.path} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-brand">
                        {names.get(p.path) ?? p.path}
                      </a>
                      {names.has(p.path) && <span className="block text-xs text-muted">{p.path}</span>}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">{fmt(p.views)}</td>
                    <td className="py-2 text-right tabular-nums">{fmt(p.visitors)}</td>
                    <td className="py-2 text-right tabular-nums text-muted">{fmt(p.viewsToday)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card overflow-x-auto p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-semibold">Latest enquiries</h2>
          <Link href="/admin/leads" className="text-sm font-semibold text-brand">
            All {fmt(leads.count ?? 0)} enquiries →
          </Link>
        </div>
        {latestLeads.length === 0 ? (
          <p className="text-sm text-muted">No enquiries yet.</p>
        ) : (
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="pb-2 font-medium">Received (IST)</th>
                <th className="pb-2 font-medium">Type</th>
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Company</th>
                <th className="pb-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {latestLeads.map((l) => (
                <tr key={l.id} className="border-t border-border">
                  <td className="py-2 text-muted">
                    {new Date(l.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
                  </td>
                  <td className="py-2">
                    {TYPE_LABEL[l.enquiry_type]}
                    {l.side && <span className="ml-1 capitalize text-muted">· {l.side}</span>}
                  </td>
                  <td className="py-2 font-medium">{l.name}</td>
                  <td className="py-2">{l.company_name ?? "—"}</td>
                  <td className="py-2">{l.source ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="text-xs text-muted">
        Content: {fmt(shares.count ?? 0)} shares · {fmt(articles.count ?? 0)} articles
      </p>
    </div>
  );
}
