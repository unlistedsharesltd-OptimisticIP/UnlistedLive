import { drhpLabel, formatINR } from "./format";
import type { Pair, Share } from "./types";

/**
 * Standard FAQs generated from the share's own data, followed by any custom
 * FAQs entered in the CMS. Used for the FAQ section and FAQPage schema.
 */
export function shareFaqs(share: Share, asOf: string | null): Pair[] {
  const name = share.name;
  const short = name.replace(/\s+(Ltd|Limited|Pvt|Private)\.?$/i, "");
  const lotValue = formatINR(share.indicative_price * share.lot_size);
  const date = asOf
    ? new Date(asOf).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "the latest update";

  const ipo =
    share.drhp_status === "approved"
      ? `${short} has received approval for its Draft Red Herring Prospectus (DRHP). An IPO may follow, but approval does not guarantee a listing or its timing.`
      : share.drhp_status === "filed"
        ? `${short} has filed its Draft Red Herring Prospectus (DRHP) with SEBI. Filing is an early step; it does not guarantee that an IPO will happen.`
        : `${short} has not filed a Draft Red Herring Prospectus (DRHP) yet, so there is no announced IPO timeline.`;

  const faqs: Pair[] = [
    {
      label: `What are ${short} unlisted shares?`,
      value: `${name} shares are not listed on any stock exchange. They can be bought or sold through private transactions and are transferred between demat accounts.`,
    },
    {
      label: `What is the ${short} unlisted share price today?`,
      value: `The indicative price of ${name} is ${formatINR(share.indicative_price)} per share as of ${date}. Unlisted prices are indicative and the final transaction price is agreed before each deal.`,
    },
    {
      label: `How can I buy ${short} unlisted shares?`,
      value: `Send an enquiry on this page with the quantity you want. Our team confirms the price, completes KYC, and the shares are transferred to your demat account after payment.`,
    },
    {
      label: `How can I sell my ${short} shares?`,
      value: `Choose "Sell" in the enquiry form with the quantity you hold. We help find a buyer at an agreed price and guide you through the demat transfer.`,
    },
    {
      label: `What is the minimum investment in ${short} shares?`,
      value: `The minimum is one lot of ${share.lot_size.toLocaleString("en-IN")} shares, which is about ${lotValue} at the current indicative price.`,
    },
    {
      label: `What is the lot size of ${short} unlisted shares?`,
      value: `The lot size is ${share.lot_size.toLocaleString("en-IN")} shares.`,
    },
    {
      label: `What is the ISIN of ${short}?`,
      value: share.isin ? `The ISIN of ${name} is ${share.isin}.` : `The ISIN for ${name} will be shared on enquiry.`,
    },
    { label: `Is ${short} planning an IPO?`, value: `${ipo} Current status: ${drhpLabel(share.drhp_status)}.` },
    {
      label: `Is it safe to invest in ${short} unlisted shares?`,
      value: `Unlisted shares carry higher risk than listed shares: limited liquidity, less public information and prices that can change sharply. Shares are held in your own demat account. Invest only what you can hold for the long term and consider professional advice.`,
    },
    {
      label: `How are ${short} unlisted shares taxed?`,
      value: `Gains on unlisted shares held for more than 24 months are long-term capital gains; shorter holdings are short-term and taxed at your slab rate. Tax rules change, so please confirm with your tax advisor.`,
    },
    {
      label: `Is there a lock-in if ${short} lists on an exchange?`,
      value: `Pre-IPO shareholders are generally locked in for 6 months from the listing date under SEBI rules.`,
    },
    {
      label: `How long does the share transfer take?`,
      value: `Once payment is received, shares are usually credited to the buyer's demat account within 1–3 working days.`,
    },
  ];

  return [...faqs, ...share.faqs];
}
