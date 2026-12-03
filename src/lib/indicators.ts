import type { PricePoint, ShareMetrics } from "./types";

const DAY = 86_400_000;

export type PriceStats = {
  asOf: string | null;
  dayChange: number | null; // ₹ vs the previous price entry
  dayChangePct: number | null;
  low52: number | null;
  high52: number | null;
  return1y: number | null; // %
};

/** Derived from the price history (entries are oldest → newest). */
export function priceStats(history: PricePoint[], current: number): PriceStats {
  if (history.length === 0) {
    return { asOf: null, dayChange: null, dayChangePct: null, low52: null, high52: null, return1y: null };
  }
  const last = history[history.length - 1];
  const prev = history.length > 1 ? history[history.length - 2] : null;
  const lastTime = new Date(last.recorded_at).getTime();

  const yearAgo = lastTime - 365 * DAY;
  const window = history.filter((p) => new Date(p.recorded_at).getTime() >= yearAgo).map((p) => p.price);
  // Price at (or just before) one year ago, only if history actually reaches back that far.
  const base = [...history].reverse().find((p) => new Date(p.recorded_at).getTime() <= yearAgo);

  return {
    asOf: last.recorded_at,
    dayChange: prev ? current - prev.price : null,
    dayChangePct: prev && prev.price ? ((current - prev.price) / prev.price) * 100 : null,
    low52: window.length ? Math.min(...window) : null,
    high52: window.length ? Math.max(...window) : null,
    return1y: base && base.price ? ((current - base.price) / base.price) * 100 : null,
  };
}

export type Indicator = { label: string; value: string; hint?: string };

/** Shown when a figure is missing or cannot be calculated. */
const NA = "N/A";
const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const inr = (v: number | null, digits = 2) =>
  v === null ? NA : `₹${v.toLocaleString("en-IN", { maximumFractionDigits: digits })}`;
const times = (v: number | null) => (v === null ? NA : `${v.toFixed(1)}x`);
const pct = (v: number | null) => (v === null ? NA : `${v.toFixed(1)}%`);
const crore = (v: number | null) =>
  v === null ? NA : `₹${v.toLocaleString("en-IN", { maximumFractionDigits: v >= 100 ? 0 : 1 })} Cr`;

/** Key indicators panel. Ratios are computed from the indicative price where inputs exist. */
export function keyIndicators(price: number, m: ShareMetrics, stats: PriceStats): Indicator[] {
  const shares = n(m.shares_outstanding);
  const eps = n(m.eps_ttm);
  const bv = n(m.book_value);
  const div = n(m.dividend_per_share);
  const revenue = n(m.revenue_cr);
  const marketCapCr = shares && price ? (price * shares) / 1e7 : null;
  // Entered 52-week range, widened by any recorded prices.
  const range = (entered: number | null, history: number | null, pick: (...v: number[]) => number) =>
    entered !== null && history !== null ? pick(entered, history) : (entered ?? history);
  const low52 = range(n(m.low_52w), stats.low52, Math.min);
  const high52 = range(n(m.high_52w), stats.high52, Math.max);

  return [
    { label: "Face value", value: inr(n(m.face_value)) },
    { label: "Book value / share", value: inr(bv) },
    { label: "52-week low", value: inr(low52) },
    { label: "52-week high", value: inr(high52) },
    { label: "1-year return", value: pct(stats.return1y) },
    { label: "P/E", value: times(price && eps && eps > 0 ? price / eps : null), hint: eps !== null && eps <= 0 ? "Loss-making" : undefined },
    { label: "Price / Sales", value: times(marketCapCr && revenue ? marketCapCr / revenue : null) },
    { label: "Price / Book", value: times(price && bv && bv > 0 ? price / bv : null) },
    { label: "Market cap", value: crore(marketCapCr) },
    { label: "Outstanding shares", value: shares === null ? NA : shares.toLocaleString("en-IN") },
    { label: "Debt / Equity", value: n(m.debt_equity) === null ? NA : n(m.debt_equity)!.toFixed(2) },
    { label: "RoE", value: pct(n(m.roe)) },
    { label: "RoA", value: pct(n(m.roa)) },
    { label: "EPS (TTM)", value: inr(eps) },
    { label: "Dividend / share", value: inr(div) },
    { label: "Dividend yield", value: pct(div !== null && price ? (div / price) * 100 : null) },
  ];
}
