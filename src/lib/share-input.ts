import { slugify } from "./format";
import { parseTable, type DataTable } from "./table";
import type { DrhpStatus, FinancialItem, Pair, ShareAbout, ShareMetrics, Statements, StatementKind } from "./types";

export type ShareInput = {
  name: string;
  slug: string;
  isin: string | null;
  sector: string;
  drhp_status: DrhpStatus;
  lot_size: number | null;
  indicative_price: number | null;
  logo_url: string | null;
  featured: boolean;
  /** Visible on the public site. Only set when the input includes it. */
  enabled?: boolean;
  overview: string;
  financials: FinancialItem[];
  // Rich stock-page fields: only set when the input includes them, so a CSV
  // import without these columns never wipes data entered in the CMS.
  shareholding_table?: DataTable | null;
  funding_table?: DataTable | null;
  statements?: Statements;
  depository?: string | null;
  metrics?: ShareMetrics;
  about?: ShareAbout;
  annual_reports?: Pair[];
  announcements?: Pair[];
  price_events?: Pair[];
  faqs?: Pair[];
};

const METRIC_KEYS: (keyof ShareMetrics)[] = [
  "face_value", "book_value", "shares_outstanding", "eps_ttm", "dividend_per_share",
  "debt_equity", "roe", "roa", "revenue_cr", "low_52w", "high_52w",
];
const ABOUT_KEYS: (keyof ShareAbout)[] = [
  "incorporated", "headquarters", "products", "management", "registrar", "pan", "website",
];
const STATEMENT_KINDS: StatementKind[] = ["income", "balance", "cashflow"];
const PAIR_KEYS = ["annual_reports", "announcements", "price_events", "faqs"] as const;

const DRHP: DrhpStatus[] = ["not_filed", "filed", "approved"];

const str = (v: unknown) => (v == null ? "" : String(v).trim());

function parseJsonArray(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  const s = str(v);
  if (!s) return [];
  const parsed = JSON.parse(s);
  if (!Array.isArray(parsed)) throw new Error("must be a JSON array");
  return parsed;
}

/**
 * Validates one share from the CMS form or a CSV/JSON import row.
 * Returns either the clean input or a human-readable error.
 */
export function parseShareInput(raw: Record<string, unknown>): { data: ShareInput } | { error: string } {
  const name = str(raw.name);
  if (!name) return { error: "Name is required" };
  const slug = slugify(str(raw.slug) || name);
  const sector = str(raw.sector);
  if (!sector) return { error: `${name}: sector is required` };

  // Accepts "filed", "DRHP Filed", "Not Filed", "not_filed", etc.
  const drhpRaw = str(raw.drhp_status).toLowerCase().replace(/[\s-]+/g, "_").replace(/^drhp_/, "") || "not_filed";
  if (!DRHP.includes(drhpRaw as DrhpStatus)) return { error: `${name}: drhp_status must be one of ${DRHP.join(", ")}` };

  // Lot size and price may be left blank (shown as "on request").
  const lotRaw = str(raw.lot_size);
  const lot = lotRaw === "" ? null : Number(lotRaw);
  if (lot !== null && (!Number.isInteger(lot) || lot < 1)) return { error: `${name}: lot_size must be a whole number ≥ 1` };

  const priceRaw = str(raw.indicative_price).replace(/[₹,\s]/g, "");
  const price = priceRaw === "" ? null : Number(priceRaw);
  if (price !== null && (!Number.isFinite(price) || price < 0)) return { error: `${name}: indicative_price must be a number` };

  let financials: FinancialItem[];
  try {
    financials = parseJsonArray(raw.financials)
      .map((f) => ({ label: str((f as FinancialItem).label), value: str((f as FinancialItem).value) }))
      .filter((f) => f.label);
  } catch {
    return { error: `${name}: financials must be a JSON array of {label, value}` };
  }

  const rich: Partial<ShareInput> = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(raw, k);
  const table = (key: string, label: string): DataTable | null => {
    try {
      return parseTable(str(raw[key]));
    } catch (e) {
      throw new Error(`${name}: ${label} ${(e as Error).message}`);
    }
  };

  try {
    // Legacy import format: shareholding as [{category, percent}] → one "Latest" column.
    if (has("shareholding")) {
      const items = parseJsonArray(raw.shareholding) as { category?: unknown; percent?: unknown }[];
      const rows = items.filter((h) => str(h.category)).map((h) => [str(h.category), str(h.percent)]);
      rich.shareholding_table = rows.length ? { columns: ["Category", "Latest"], rows } : null;
    }
    if (has("shareholding_table")) rich.shareholding_table = table("shareholding_table", "shareholding table");
    if (has("funding_table")) rich.funding_table = table("funding_table", "funding history");

    if (STATEMENT_KINDS.some((k) => has(`stmt_annual_${k}`) || has(`stmt_quarterly_${k}`))) {
      const statements: Statements = {};
      for (const period of ["annual", "quarterly"] as const) {
        for (const kind of STATEMENT_KINDS) {
          const t = table(`stmt_${period}_${kind}`, `${period} ${kind} statement`);
          if (t) statements[period] = { ...statements[period], [kind]: t };
        }
      }
      rich.statements = statements;
    }
  } catch (e) {
    return { error: (e as Error).message };
  }

  if (has("depository")) rich.depository = str(raw.depository) || null;

  if (METRIC_KEYS.some((k) => has(`metric_${k}`))) {
    const metrics: ShareMetrics = {};
    for (const k of METRIC_KEYS) {
      const v = str(raw[`metric_${k}`]).replace(/[₹,%\s]/g, "");
      if (v === "") continue;
      const n = Number(v);
      if (!Number.isFinite(n)) return { error: `${name}: ${k.replace(/_/g, " ")} must be a number` };
      metrics[k] = n;
    }
    rich.metrics = metrics;
  }

  if (ABOUT_KEYS.some((k) => has(`about_${k}`))) {
    const about: ShareAbout = {};
    for (const k of ABOUT_KEYS) {
      const v = str(raw[`about_${k}`]);
      if (v) about[k] = v;
    }
    rich.about = about;
  }

  for (const key of PAIR_KEYS) {
    if (!has(key)) continue;
    try {
      rich[key] = parseJsonArray(raw[key])
        .map((p) => {
          const url = str((p as Pair).url);
          return { label: str((p as Pair).label), value: str((p as Pair).value), ...(/^https?:\/\//i.test(url) ? { url } : {}) };
        })
        .filter((p) => p.label && p.value);
    } catch {
      return { error: `${name}: ${key.replace(/_/g, " ")} must be a JSON array of {label, value}` };
    }
  }

  const featuredRaw = raw.featured;
  const featured = featuredRaw === true || ["true", "yes", "1", "on"].includes(str(featuredRaw).toLowerCase());
  if ("enabled" in raw) rich.enabled = raw.enabled === true || ["true", "yes", "1", "on"].includes(str(raw.enabled).toLowerCase());

  return {
    data: {
      name,
      slug,
      isin: str(raw.isin).toUpperCase() || null,
      sector,
      drhp_status: drhpRaw as DrhpStatus,
      lot_size: lot,
      indicative_price: price === null ? null : Math.round(price * 100) / 100,
      logo_url: str(raw.logo_url) || null,
      featured,
      overview: str(raw.overview),
      financials,
      ...rich,
    },
  };
}
