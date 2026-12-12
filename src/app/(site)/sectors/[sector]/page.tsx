import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { siteConfig } from "@/config/site";
import { getShares } from "@/lib/data";
import { ShareCard } from "@/components/shares/ShareBits";
import { sectorSlug, sectorUrl, shareUrl } from "@/lib/urls";
import type { Share } from "@/lib/types";

/** Sector hub: links to every enabled share in one sector (and back from each share page). */
async function sectorData(param: string) {
  const shares = await getShares();
  const list = shares.filter((s) => sectorSlug(s.sector) === param);
  if (!list.length) return null;
  const others = [...new Set(shares.map((s) => s.sector))].filter((s) => s !== list[0].sector).sort();
  return { sector: list[0].sector, list, others };
}

export async function generateStaticParams() {
  const sectors = [...new Set((await getShares()).map((s) => sectorSlug(s.sector)))];
  return sectors.length ? sectors.map((sector) => ({ sector })) : [{ sector: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/sectors/[sector]">): Promise<Metadata> {
  const data = await sectorData((await params).sector);
  if (!data) notFound();
  const { sector, list } = data;
  const names = list.slice(0, 3).map((s) => s.name.replace(/\s+(Ltd|Limited|Pvt|Private)\.?$/i, ""));
  return {
    title: `${sector} Unlisted Shares — Price List`,
    description: `Indicative prices of ${list.length} ${sector} unlisted and pre-IPO share${list.length === 1 ? "" : "s"}, including ${names.join(", ")}. Compare lot sizes and DRHP status, and buy or sell with ${siteConfig.name}.`,
    alternates: { canonical: sectorUrl(sector) },
    // A one-company hub is thin; keep it out of the index but let crawlers follow its links.
    robots: { index: list.length >= 2, follow: true },
  };
}

export default function SectorPage({ params }: PageProps<"/sectors/[sector]">) {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted">Loading…</p>}>
      {params.then(({ sector }) => (
        <SectorHub param={sector} />
      ))}
    </Suspense>
  );
}

async function SectorHub({ param }: { param: string }) {
  const data = await sectorData(param);
  if (!data) notFound();
  const { sector, list, others } = data;
  const base = siteConfig.url.replace(/\/$/, "");

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: base },
        { "@type": "ListItem", position: 2, name: "All Shares", item: `${base}/shares` },
        { "@type": "ListItem", position: 3, name: sector, item: base + sectorUrl(sector) },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${sector} unlisted shares`,
      itemListElement: list.map((s: Share, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: base + shareUrl(s.slug) })),
    },
  ];

  return (
    <div className="mx-auto max-w-page px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-brand">
              Home
            </Link>{" "}
            /
          </li>
          <li>
            <Link href="/shares" className="hover:text-brand">
              All Shares
            </Link>{" "}
            /
          </li>
          <li aria-current="page" className="font-medium text-foreground">
            {sector}
          </li>
        </ol>
      </nav>

      <h1 className="mt-4 text-3xl font-bold">{sector} unlisted shares</h1>
      <p className="mb-6 mt-2 max-w-3xl text-muted">
        Indicative prices, lot sizes and DRHP status for {list.length} {sector} compan{list.length === 1 ? "y" : "ies"} in the unlisted
        and pre-IPO market. Open a company for its financials, shareholding and FAQs, or send a buy or sell enquiry.
      </p>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((s) => (
          <li key={s.id}>
            <ShareCard share={s} />
          </li>
        ))}
      </ul>

      {others.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Other sectors</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {others.map((o) => (
              <li key={o}>
                <Link href={sectorUrl(o)} className="block rounded-full border border-border px-3 py-1 hover:border-brand hover:text-brand">
                  {o}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-xs text-muted">{siteConfig.complianceNotice}</p>
    </div>
  );
}
