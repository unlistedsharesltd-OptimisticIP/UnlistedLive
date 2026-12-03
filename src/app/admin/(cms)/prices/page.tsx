import { requireAdminPage } from "@/lib/supabase/server";
import { PriceBoard, type PriceRow } from "@/components/admin/PriceBoard";

type ShareRow = { id: string; name: string; slug: string; isin: string | null; sector: string; indicative_price: number | null; enabled: boolean };
type HistoryRow = { share_id: string; price: number; recorded_at: string };

const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** "Today, 10:30 am" / "Yesterday" / "3 days ago" / "Never", relative to today's IST date. */
function updatedLabel(iso: string | null): { updatedText: string; stale: boolean } {
  if (!iso) return { updatedText: "Never", stale: true };
  const today = istDay(new Date());
  const day = istDay(new Date(iso));
  if (day === today) {
    const time = new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
    return { updatedText: `Today, ${time}`, stale: false };
  }
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  return { updatedText: days === 1 ? "Yesterday" : `${days} days ago`, stale: true };
}

export const instant = false; // admin data is per-request; see lib/supabase/server.ts

export default async function PricesPage() {
  const supabase = await requireAdminPage();
  const { data: shares, error } = await supabase
    .from("shares")
    .select("id, name, slug, isin, sector, indicative_price, enabled")
    .order("name");
  if (error) throw error;

  // Each share's last two price points (exact, however long the history grows).
  const recent = new Map<string, HistoryRow[]>(
    await Promise.all(
      ((shares ?? []) as ShareRow[]).map(async (s) => {
        const { data } = await supabase
          .from("share_price_history")
          .select("share_id, price, recorded_at")
          .eq("share_id", s.id)
          .order("recorded_at", { ascending: false })
          .limit(2);
        return [s.id, (data ?? []) as HistoryRow[]] as const;
      }),
    ),
  );

  const rows: PriceRow[] = ((shares ?? []) as ShareRow[]).map((s) => {
    const [last, prev] = recent.get(s.id) ?? [];
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      isin: s.isin,
      sector: s.sector,
      price: Number(s.indicative_price ?? 0), // 0 = not set
      enabled: s.enabled,
      previousPrice: prev ? Number(prev.price) : null,
      ...updatedLabel(last?.recorded_at ?? null),
    };
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Update prices</h1>
      <p className="mb-6 mt-1 max-w-3xl text-sm text-muted">
        Type new prices only for shares that changed, press <kbd className="rounded border border-border px-1">Enter</kbd> to
        move to the next share, then <strong>Save all</strong>. Each saved price is added to that share&apos;s public price chart.
      </p>
      <PriceBoard rows={rows} />
    </div>
  );
}
