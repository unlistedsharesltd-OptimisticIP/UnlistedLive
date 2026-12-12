import type { Metadata } from "next";
import { LeadForm } from "@/components/forms/LeadForm";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Become a Channel Partner",
  description: `Partner with ${siteConfig.name} to offer your clients access to unlisted and pre-IPO shares.`,
  alternates: { canonical: "/channel-partner" },
};

// Draft copy — replace with client-approved text. Images live in public/channel-partner/ and can be swapped
// for photos with the same file names (or update the paths below).
const whoCanPartner = [
  "Wealth managers and financial advisors",
  "Mutual fund distributors",
  "Chartered accountants and tax consultants",
  "Sub-brokers and authorised persons",
  "Family offices and investment consultants",
];

const benefits = [
  {
    img: "/channel-partner/research.svg",
    title: "Research your clients can use",
    text: "Indicative prices, key financials, shareholding and price history for each unlisted company, all in one place.",
  },
  {
    img: "/channel-partner/support.svg",
    title: "A dedicated point of contact",
    text: "Our team handles price discovery, documentation and the share transfer, and keeps you updated at each step.",
  },
];

const steps = [
  { title: "Register your interest", text: "Fill in the form with your details and the kind of clients you serve." },
  { title: "Introductory call", text: "We explain how the unlisted market works, our process, and the commercial terms." },
  { title: "Onboarding", text: "Complete the partner agreement and KYC, and get your partner contact details." },
  { title: "Refer clients", text: "Share client enquiries with us. We guide them through pricing, KYC and transfer." },
];

export default function ChannelPartnerPage() {
  return (
    <div className="mx-auto max-w-page px-4 py-10">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Channel partners</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Grow your practice with unlisted &amp; pre-IPO shares</h1>
          <p className="mt-4 text-muted">
            Clients increasingly ask about companies before they list. As a {siteConfig.name} channel partner, you can
            offer them access to unlisted and pre-IPO shares, with our team handling pricing, paperwork and transfer.
          </p>
          <a href="#partner-form" className="btn-primary mt-6 inline-flex py-3">Become a partner</a>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- static illustration */}
        <img src="/channel-partner/network.svg" alt="A network of partners connected to VaradShares" width={480} height={320} className="w-full rounded-3xl" />
      </div>

      <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_420px]">
        <div>
          <h2 className="text-2xl font-semibold">Why partner with us</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {benefits.map((b) => (
              <div key={b.title} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element -- static illustration */}
                <img src={b.img} alt="" width={480} height={320} className="w-full" />
                <div className="p-5">
                  <h3 className="font-semibold">{b.title}</h3>
                  <p className="mt-1 text-sm text-muted">{b.text}</p>
                </div>
              </div>
            ))}
          </div>

          <h2 className="mt-12 text-2xl font-semibold">Who can partner</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {whoCanPartner.map((w) => (
              <li key={w} className="flex items-start gap-2">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
          </ul>

          <h2 className="mt-12 text-2xl font-semibold">How it works</h2>
          <ol className="mt-4 space-y-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-10 rounded-lg bg-warning-bg p-4 text-sm text-warning-fg">
            Partners must follow all regulations that apply to them and must not promise returns or guaranteed prices
            to clients. {siteConfig.complianceNotice}
          </p>
        </div>

        <aside id="partner-form" className="scroll-mt-28 lg:sticky lg:top-20 lg:self-start">
          <LeadForm enquiryType="contact" title="Become a channel partner" submitLabel="Send partner enquiry" />
        </aside>
      </div>
    </div>
  );
}
