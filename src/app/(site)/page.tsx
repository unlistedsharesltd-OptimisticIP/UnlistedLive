import Link from "@/components/Link";
import { siteConfig } from "@/config/site";
import { getShares } from "@/lib/data";
import { ShareCard } from "@/components/shares/ShareBits";
import { DotGlobe } from "@/components/three/DotGlobe";
import { DotWave } from "@/components/three/DotWave";
import { Reveal } from "@/components/site/Reveal";

export default async function HomePage() {
  const featured = (await getShares()).filter((s) => s.featured).slice(0, 6);
  const { hero } = siteConfig;

  return (
    <>
      {/* Hero */}
      <section className="relative -mt-[4.25rem] overflow-hidden pt-[4.25rem]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_30%,var(--brand-light),transparent_70%),radial-gradient(40%_40%_at_10%_10%,color-mix(in_srgb,var(--accent)_12%,transparent),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 pb-4 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-10">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-muted backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
              {hero.badge}
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              {hero.lead}{" "}
              <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">{hero.highlight}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">{siteConfig.description}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/shares" className="btn-primary px-6 py-3 text-base">
                Browse all shares <span aria-hidden>→</span>
              </Link>
              <Link href="/sell-esop" className="btn-outline px-6 py-3 text-base">
                Sell your ESOP shares
              </Link>
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-y-6 sm:flex sm:divide-x sm:divide-border">
              {siteConfig.stats.map((s) => (
                <div key={s.label} className="sm:px-5 sm:first:pl-0">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-bold text-foreground">{s.value}</dd>
                  <dd className="mt-0.5 text-xs uppercase tracking-wide text-muted">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[340px] sm:max-w-[460px] lg:max-w-[540px]">
            <DotGlobe
              markers={siteConfig.globeMarkers}
              zoom={1.9}
              className="[mask-image:radial-gradient(circle_closest-side,black_80%,transparent_100%)]"
              ariaLabel="Interactive globe with country outlines, focused on India and its startup and pre-IPO hubs: Mumbai, Delhi NCR, Bengaluru, Kolkata, Hyderabad, Chennai, Pune and Ahmedabad"
            />
            <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-muted">
              Drag to explore India&apos;s pre-IPO hubs
            </p>
          </div>
        </div>

        {/* Dot-wave band */}
        <div className="relative h-28 sm:h-40">
          <DotWave />
        </div>
      </section>

      {/* Featured shares */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <Reveal>
          <p className="eyebrow">01 / Featured</p>
          <div className="mb-8 mt-2 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-bold sm:text-4xl">Featured shares</h2>
            <Link href="/shares" className="shrink-0 text-sm font-semibold text-brand">View all →</Link>
          </div>
        </Reveal>
        {featured.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((s, i) => (
              <Reveal key={s.id} delay={i * 80}>
                <ShareCard share={s} />
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="card p-6 text-muted">Featured shares will appear here soon.</p>
        )}
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <Reveal>
          <p className="eyebrow">02 / How it works</p>
          <h2 className="mb-8 mt-2 text-3xl font-bold sm:text-4xl">From enquiry to demat, in four steps</h2>
        </Reveal>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {siteConfig.howItWorks.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 100} className="card h-full p-6">
                <span className="outline-num block text-5xl font-extrabold leading-none" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted">{step.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-dark px-6 py-10 text-white sm:px-10 sm:py-14">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-accent/30 blur-3xl"
            />
            <p className="eyebrow text-white/60!">03 / Sell ESOPs</p>
            <h2 className="mt-2 max-w-xl text-3xl font-bold sm:text-4xl">Holding ESOPs or unlisted shares?</h2>
            <p className="mt-3 max-w-xl text-white/75">
              Tell us what you hold and we&apos;ll help you explore liquidity options.
            </p>
            <Link href="/contact" className="btn mt-6 bg-white px-6 py-3 text-base text-brand hover:bg-brand-light">
              Get a callback <span aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
