import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { siteConfig } from "@/config/site";
import { getPriceHistory, getPublishedArticles, getShareBySlug, getShareRedirect, getShares } from "@/lib/data";
import { drhpLabel, formatINR, hasPrice, priceLabel } from "@/lib/format";
import { keyIndicators, priceStats } from "@/lib/indicators";
import { shareFaqs } from "@/lib/share-faqs";
import { sectorUrl, shareUrl, slugFromParam, SHARE_URL_SUFFIX } from "@/lib/urls";
import { CompanyLogo, ShareCard } from "@/components/shares/ShareBits";
import { PriceChart } from "@/components/shares/PriceChart";
import { FinancialStatements } from "@/components/shares/FinancialStatements";
import { ShareholdingSection } from "@/components/shares/ShareholdingSection";
import { EnquiryPanel } from "@/components/shares/EnquiryPanel";
import type { Share } from "@/lib/types";

/** Pre-builds enabled shares so their pages are served from the CDN cache. Shares
 * enabled later are built on their first visit and cached the same way. */
export async function generateStaticParams() {
  const shares = await getShares();
  // At least one entry is required; an unknown slug simply 404s.
  return shares.length ? shares.map((s) => ({ slug: s.slug + SHARE_URL_SUFFIX })) : [{ slug: "none" }];
}

/** The live share for a route param; a renamed or removed share's old URL 301s, anything else 404s. */
async function resolveShare(param: string): Promise<Share> {
  const slug = slugFromParam(param);
  const share = slug ? await getShareBySlug(slug) : null;
  if (share) return share;
  if (slug) {
    const to = await getShareRedirect(slug);
    if (to !== null) permanentRedirect(to ? shareUrl(to) : "/shares");
  }
  notFound();
}

const shortNameOf = (name: string) => name.replace(/\s+(Ltd|Limited|Pvt|Private)\.?$/i, "");

export async function generateMetadata({ params }: PageProps<"/shares/[slug]">): Promise<Metadata> {
  const share = await resolveShare((await params).slug);
  const short = shortNameOf(share.name);
  const priced = hasPrice(share.indicative_price);
  // Search results show ~60–70 characters; long company names drop the brand, then "Buy & Sell".
  const title = [
    `${short} Unlisted Share Price Today | Buy & Sell | ${siteConfig.name}`,
    `${short} Unlisted Share Price Today | Buy & Sell`,
  ].find((t) => t.length <= 70) ?? `${short} Unlisted Share Price Today`;
  const details = [share.isin && `ISIN ${share.isin}`, share.lot_size && `lot size ${share.lot_size.toLocaleString("en-IN")}`].filter(Boolean);
  const description = `${short} unlisted share price today: ${priced ? `${formatINR(share.indicative_price!)} (indicative)` : "on request"}.${details.length ? ` ${details.join(", ").replace(/^./, (c) => c.toUpperCase())}.` : ""} Check financials, shareholding & buy or sell ${short} shares.`;
  const url = shareUrl(share.slug);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // Price-on-request pages stay out of the index until a price is published.
    robots: { index: priced, follow: true },
    openGraph: { title, description, type: "website", url, siteName: siteConfig.name },
  };
}

export default function ShareDetailPage({ params }: PageProps<"/shares/[slug]">) {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted">Loading…</p>}>
      {params.then(({ slug }) => (
        <ShareDetail slug={slug} />
      ))}
    </Suspense>
  );
}

const SECTIONS = [
  ["chart", "Chart"],
  ["indicators", "Indicators"],
  ["financials", "Financials"],
  ["shareholding", "Shareholding"],
  ["funding", "Funding"],
  ["about", "About"],
  ["how-to-buy", "How to buy"],
  ["news", "News"],
  ["faq", "FAQ"],
] as const;

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-28 p-5 sm:p-6">
      <p className="eyebrow !text-accent-dark">{eyebrow}</p>
      <h2 className="mb-4 mt-1 text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function hasStatements(s: Share) {
  return Object.values(s.statements ?? {}).some((p) => p && Object.keys(p).length > 0);
}

/** Paragraphs split on blank lines; an ALL-CAPS first line (e.g. "SNAPSHOT") becomes a sub-heading. */
function Overview({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      {text.split(/\n\s*\n/).map((block, i) => {
        const [first, ...rest] = block.trim().split("\n");
        const heading = rest.length > 0 && /[A-Z]/.test(first) && !/[a-z]/.test(first) && first.length <= 90;
        return heading ? (
          <div key={i}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand">{first}</h3>
            <p className="mt-1 whitespace-pre-line">{rest.join("\n")}</p>
          </div>
        ) : (
          <p key={i} className="whitespace-pre-line">{block.trim()}</p>
        );
      })}
    </div>
  );
}

function BuyPanel({ share }: { share: Share }) {
  return (
    <>
      <EnquiryPanel share={{ id: share.id, name: share.name, price: share.indicative_price, lotSize: share.lot_size }} />
      {siteConfig.whatsapp.number && (
        <a
          href={`https://wa.me/${siteConfig.whatsapp.number}?text=${encodeURIComponent(`Hi, I'm interested in ${share.name} unlisted shares.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline mt-3 w-full py-2.5"
        >
          Chat on WhatsApp
        </a>
      )}
    </>
  );
}

async function ShareDetail({ slug }: { slug: string }) {
  const share = await resolveShare(slug);
  const [history, allShares, articles] = await Promise.all([getPriceHistory(share.id), getShares(), getPublishedArticles()]);

  const price = share.indicative_price ?? 0; // 0 = price on request
  const stats = priceStats(history, price);
  const indicators = keyIndicators(price, share.metrics ?? {}, stats);
  const faqs = shareFaqs(share, stats.asOf);
  const about = share.about ?? {};
  const shortName = shortNameOf(share.name);
  const priced = hasPrice(share.indicative_price);
  const dateIST = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const trend =
    stats.return1y !== null
      ? `${shortName}'s indicative price is ${stats.return1y >= 0 ? "up" : "down"} ${Math.abs(stats.return1y).toFixed(1)}% over the past year.`
      : stats.low52 !== null && stats.high52 !== null && stats.high52 > stats.low52
        ? `${shortName}'s indicative price has ranged from ${formatINR(stats.low52)} to ${formatINR(stats.high52)} over the past year.`
        : null;

  const related = [
    ...allShares.filter((s) => s.id !== share.id && s.sector === share.sector),
    ...allShares.filter((s) => s.id !== share.id && s.sector !== share.sector),
  ].slice(0, 8);
  const mentions = articles.filter((a) => `${a.title} ${a.content}`.toLowerCase().includes(shortName.toLowerCase()));
  const relatedArticles = (mentions.length ? mentions : articles).slice(0, 3);

  const base = siteConfig.url.replace(/\/$/, "");
  const url = base + shareUrl(share.slug);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": ["Product", "FinancialProduct"],
      name: `${share.name} unlisted shares`,
      description: share.overview || `${share.name} unlisted shares (${share.sector}).`,
      url,
      image: share.logo_url ?? undefined,
      brand: { "@type": "Brand", name: share.name },
      category: share.sector,
      identifier: share.isin ? { "@type": "PropertyValue", propertyID: "ISIN", value: share.isin } : undefined,
      provider: { "@type": "Organization", name: siteConfig.name, url: base },
      disambiguatingDescription: siteConfig.complianceNotice,
      offers: priced
        ? {
            "@type": "Offer",
            price: share.indicative_price,
            priceCurrency: "INR",
            url,
            seller: { "@type": "Organization", name: siteConfig.name },
          }
        : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "All Shares", item: `${base}/shares` },
        { "@type": "ListItem", position: 3, name: share.sector, item: base + sectorUrl(share.sector) },
        { "@type": "ListItem", position: 4, name: share.name, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.label, acceptedAnswer: { "@type": "Answer", text: f.value } })),
    },
  ];

  const up = (stats.dayChange ?? 0) >= 0;

  return (
    <div className="mx-auto max-w-page px-4 py-6">
      <script
        type="application/ld+json"
        // JSON-LD must be raw JSON; "<" is escaped so content can't close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Breadcrumbs */}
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
          <li>
            <Link href={sectorUrl(share.sector)} className="hover:text-brand">
              {share.sector}
            </Link>{" "}
            /
          </li>
          <li aria-current="page" className="font-medium text-foreground">
            {share.name}
          </li>
        </ol>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {/* 1. Header / hero */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <CompanyLogo share={share} size={64} />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold sm:text-3xl">{share.name}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={sectorUrl(share.sector)}
                    className="rounded-full bg-brand-light px-2.5 py-0.5 font-semibold text-brand hover:underline"
                  >
                    {share.sector}
                  </Link>
                  {share.isin && <span className="font-mono text-muted">ISIN {share.isin}</span>}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-2">
              <div>
                <p className="text-xs text-muted">Indicative price</p>
                <p className="text-4xl font-extrabold text-foreground">{priceLabel(share.indicative_price)}</p>
              </div>
              {hasPrice(share.indicative_price) && stats.dayChange !== null && stats.dayChangePct !== null && (
                <p className={`pb-1 text-lg font-semibold ${up ? "text-accent-dark" : "text-red-600"}`}>
                  {up ? "▲" : "▼"} {formatINR(Math.abs(stats.dayChange))} ({Math.abs(stats.dayChangePct).toFixed(2)}%)
                </p>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              {priced && `Price as of ${dateIST(stats.asOf ?? share.updated_at)} · `}Last reviewed {dateIST(share.updated_at)} · Reviewed
              by {siteConfig.name} research
              {priced && stats.dayChange !== null && " · change vs previous update"}
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
              <span
                className={`rounded-full px-3 py-1 ${share.drhp_status === "not_filed" ? "bg-slate-100 text-muted" : "bg-accent/10 text-accent-dark"}`}
              >
                DRHP filed: {share.drhp_status === "not_filed" ? "No" : "Yes"}
                {share.drhp_status === "approved" && " · Approved"}
              </span>
              {share.depository && (
                <span className="rounded-full bg-brand-light px-3 py-1 text-brand">Depository: {share.depository}</span>
              )}
              {share.lot_size !== null && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-muted">
                  Lot size: {share.lot_size.toLocaleString("en-IN")}
                </span>
              )}
            </div>
          </section>

          {/* Buy panel: here on phones, pinned in the right column on desktop */}
          <div className="lg:hidden">
            <BuyPanel share={share} />
          </div>

          {/* Section nav */}
          <nav
            aria-label="Sections"
            className="sticky top-[4.75rem] z-30 overflow-x-auto rounded-full border border-border bg-surface/90 px-1 py-1 backdrop-blur [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <ul className="flex gap-1 whitespace-nowrap text-sm">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="block rounded-full px-3 py-1.5 text-muted hover:bg-brand-light hover:text-brand">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* 2. Price chart */}
          <Section id="chart" eyebrow="Price snapshot" title="Indicative price history">
            <PriceChart data={history} events={share.price_events ?? []} />
            {trend && <p className="mt-3 text-sm">{trend}</p>}
          </Section>

          {/* 3. Key indicators */}
          <Section id="indicators" eyebrow="Key indicators" title="Valuation & fundamentals">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {indicators.map((i) => (
                <div key={i.label} className="rounded-xl bg-background p-3">
                  <dt className="text-xs text-muted">{i.label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{i.value}</dd>
                  {i.hint && <dd className="text-xs text-muted">{i.hint}</dd>}
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">Ratios use the current indicative price and the latest reported figures.</p>
          </Section>

          {/* 4. Financial performance */}
          <Section id="financials" eyebrow="Financial performance" title="Financial statements">
            {share.financials.length > 0 && !hasStatements(share) && (
              <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {share.financials.map((f) => (
                  <div key={f.label} className="rounded-xl bg-background p-3">
                    <dt className="text-xs text-muted">{f.label}</dt>
                    <dd className="mt-1 font-semibold">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {hasStatements(share) ? (
              <FinancialStatements statements={share.statements} />
            ) : (
              <p className="text-sm text-muted">Detailed statements will be published soon.</p>
            )}
          </Section>

          {/* 5. Shareholding */}
          <Section id="shareholding" eyebrow="Ownership" title="Shareholding pattern">
            {share.shareholding_table ? (
              <ShareholdingSection table={share.shareholding_table} />
            ) : (
              <p className="text-sm text-muted">Shareholding details will be published soon.</p>
            )}
          </Section>

          {/* 6. Capital & fundraise history */}
          <Section id="funding" eyebrow="Capital" title="Funding & allotment history">
            {share.funding_table ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-brand-dark text-left text-xs uppercase tracking-wide text-white">
                    <tr>
                      {share.funding_table.columns.map((c, i) => (
                        <th key={c + i} className="px-4 py-3 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {share.funding_table.rows.map((r, ri) => (
                      <tr key={ri} className="border-t border-border odd:bg-background">
                        {r.map((v, ci) => (
                          <td
                            key={ci}
                            className={`px-4 py-3 ${ci === 0 ? "whitespace-nowrap font-semibold text-brand-dark" : ""}`}
                          >
                            {v || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">Funding history will be published soon.</p>
            )}
          </Section>

          {/* 7–8. About & annual reports */}
          <Section id="about" eyebrow="Company" title={`About ${share.name}`}>
            {share.overview && <Overview text={share.overview} />}
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              {[
                ["Incorporated", about.incorporated],
                ["Headquarters / registered office", about.headquarters],
                ["Registrar & transfer agent (RTA)", about.registrar],
                ["PAN", about.pan],
                ["ISIN", share.isin],
                ["Depository", share.depository],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              {about.website && (
                <div>
                  <dt className="text-xs text-muted">Website</dt>
                  <dd>
                    <a
                      href={about.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="font-medium text-brand hover:underline"
                    >
                      {about.website.replace(/^https?:\/\//, "")}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {about.products && (
              <>
                <h3 className="mt-6 font-semibold">Products & services</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{about.products}</p>
              </>
            )}
            {about.management && (
              <>
                <h3 className="mt-6 font-semibold">Management & board</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{about.management}</p>
              </>
            )}
            {share.annual_reports.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold">Annual reports</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {share.annual_reports.map((r) => (
                    <li key={r.label + r.value}>
                      <a href={r.value} target="_blank" rel="noopener noreferrer nofollow" className="btn-outline py-1.5">
                        {r.label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          {/* 9. How to buy & sell */}
          <Section id="how-to-buy" eyebrow="Process" title={`How to buy or sell ${shortName} shares`}>
            <ol className="grid gap-4 sm:grid-cols-2">
              {siteConfig.buySell.steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="outline-num text-3xl font-extrabold leading-none" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="text-sm text-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <h3 className="mt-6 font-semibold">KYC documents needed</h3>
            <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
              {siteConfig.buySell.kycDocuments.map((d) => (
                <li key={d} className="flex gap-2">
                  <span className="text-accent-dark" aria-hidden>
                    ✓
                  </span>
                  {d}
                </li>
              ))}
            </ul>
          </Section>

          {/* 10. News & insights */}
          <Section id="news" eyebrow="News & insights" title="Latest news">
            {share.announcements.length > 0 ? (
              <ul className="divide-y divide-border">
                {share.announcements.map((a) => (
                  <li key={a.label + a.value} className="flex gap-4 py-3 text-sm">
                    <span className="w-28 shrink-0 text-muted">{a.label}</span>
                    {a.url ? (
                      <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-brand hover:underline">
                        {a.value} ↗
                      </a>
                    ) : (
                      <span>{a.value}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No recent news.</p>
            )}
            {relatedArticles.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold">From the Knowledge Centre</h3>
                <ul className="mt-2 grid gap-3 sm:grid-cols-3">
                  {relatedArticles.map((a) => (
                    <li key={a.id}>
                      <Link
                        href={`/knowledge-centre/${a.slug}`}
                        className="block h-full rounded-xl bg-background p-4 hover:bg-brand-light"
                      >
                        <p className="font-semibold">{a.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{a.excerpt}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          {/* 11. FAQ */}
          <Section id="faq" eyebrow="FAQ" title={`${shortName} unlisted shares — FAQs`}>
            <div className="space-y-2">
              {faqs.map((f) => (
                <details key={f.label} className="rounded-xl border border-border px-4 py-3">
                  <summary className="cursor-pointer font-medium">{f.label}</summary>
                  <p className="mt-2 text-sm text-muted">{f.value}</p>
                </details>
              ))}
            </div>
          </Section>

          {/* 14. Trust (only shown when real entries are configured) */}
          {(siteConfig.trust.credentials.length > 0 || siteConfig.trust.testimonials.length > 0) && (
            <section className="card p-5 sm:p-6">
              {siteConfig.trust.credentials.length > 0 && (
                <ul className="flex flex-wrap gap-2 text-sm">
                  {siteConfig.trust.credentials.map((c) => (
                    <li key={c} className="rounded-full bg-brand-light px-3 py-1 font-medium text-brand">
                      {c}
                    </li>
                  ))}
                </ul>
              )}
              {siteConfig.trust.testimonials.length > 0 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {siteConfig.trust.testimonials.map((t) => (
                    <figure key={t.name} className="rounded-xl bg-background p-4">
                      <blockquote className="text-sm">“{t.quote}”</blockquote>
                      <figcaption className="mt-2 text-xs text-muted">
                        — {t.name}, {t.role}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 12. Compliance footer */}
          <section className="rounded-2xl border-2 border-warning-fg/25 bg-warning-bg p-5 text-sm text-warning-fg">
            <p className="font-semibold">Indicative price, not an offer.</p>
            <p className="mt-1">
              {hasPrice(share.indicative_price)
                ? `${formatINR(share.indicative_price)} is an indicative price for ${share.name}`
                : `The price of ${share.name} is shared on request`}{" "}
              and is not an offer or solicitation to
              buy or sell securities. {siteConfig.complianceNotice} Unlisted shares may be illiquid, carry limited disclosures and
              can lose value. DRHP status: {drhpLabel(share.drhp_status)}.
            </p>
            <p className="mt-2 text-xs">
              Last updated:{" "}
              {new Date(stats.asOf ?? share.updated_at).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST ·{" "}
              <Link href="/disclaimer" className="underline">
                Full disclaimer
              </Link>
            </p>
          </section>
        </div>

        <aside className="hidden lg:block">
          {/* Scrolls on its own once the enquiry form opens, so the whole form stays reachable. */}
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl [scrollbar-width:thin]">
            <BuyPanel share={share} />
          </div>
        </aside>
      </div>

      {/* Related stocks carousel */}
      {related.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-2xl font-bold">Related unlisted shares</h2>
            <Link href={sectorUrl(share.sector)} className="text-sm font-semibold text-brand">
              More {share.sector} shares →
            </Link>
          </div>
          <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4">
            {related.map((s) => (
              <li key={s.id} className="w-72 shrink-0 snap-start">
                <ShareCard share={s} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
