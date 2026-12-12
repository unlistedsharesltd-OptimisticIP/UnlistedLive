import type { Metadata } from "next";
import { getShares } from "@/lib/data";
import Link from "@/components/Link";
import { SharesDirectory } from "@/components/shares/SharesDirectory";
import { sectorUrl } from "@/lib/urls";

export const metadata: Metadata = {
  title: "All Unlisted Shares",
  description: "Search unlisted and pre-IPO shares by company name or ISIN. Filter by sector and DRHP status. Indicative prices only.",
  alternates: { canonical: "/shares" },
};

export default async function SharesPage() {
  const shares = await getShares();
  const sectors = [...new Set(shares.map((s) => s.sector))].sort();
  return (
    <div className="mx-auto max-w-page px-4 py-10">
      <h1 className="text-3xl font-bold">All unlisted shares</h1>
      <p className="mb-6 mt-2 text-muted">Indicative prices for unlisted and pre-IPO companies.</p>
      <SharesDirectory shares={shares} />
      {sectors.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Browse by sector</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {sectors.map((s) => (
              <li key={s}>
                <Link href={sectorUrl(s)} className="block rounded-full border border-border px-3 py-1 hover:border-brand hover:text-brand">
                  {s}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
