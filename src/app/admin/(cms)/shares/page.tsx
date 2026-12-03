import Link from "next/link";
import { requireAdminPage } from "@/lib/supabase/server";
import { SharesTable, type ShareListRow } from "@/components/admin/SharesTable";

export const instant = false; // admin data is per-request; see lib/supabase/server.ts

export default async function AdminSharesPage() {
  const supabase = await requireAdminPage();
  const { data, error } = await supabase
    .from("shares")
    .select("id, name, slug, sector, drhp_status, indicative_price, featured, enabled, updated_at")
    .order("name");
  if (error) throw error;
  const shares = data as ShareListRow[];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Shares ({shares.length})</h1>
          <p className="mt-1 text-sm text-muted">Disabled shares are hidden from the website, search engines and the sitemap.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/shares/import" className="btn-outline">Bulk import</Link>
          <Link href="/admin/shares/new" className="btn-primary">+ New share</Link>
        </div>
      </div>
      <SharesTable shares={shares} />
    </div>
  );
}
