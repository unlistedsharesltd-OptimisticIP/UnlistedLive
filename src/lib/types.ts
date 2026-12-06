import type { DataTable } from "./table";

export type DrhpStatus = "not_filed" | "filed" | "approved";

export type FinancialItem = { label: string; value: string };
export type ShareholdingItem = { category: string; percent: number };
/** Generic label/value pair used for reports, announcements, events and FAQs. */
/** `url` is optional; used by announcements (news) to link to the full story. */
export type Pair = { label: string; value: string; url?: string };

export type ShareMetrics = {
  face_value?: number | null;
  book_value?: number | null;
  shares_outstanding?: number | null;
  eps_ttm?: number | null;
  dividend_per_share?: number | null;
  debt_equity?: number | null;
  roe?: number | null;
  roa?: number | null;
  revenue_cr?: number | null;
  /** 52-week range as entered (the price history extends it once it covers a year). */
  low_52w?: number | null;
  high_52w?: number | null;
};

export type StatementKind = "income" | "balance" | "cashflow";
export type Statements = Partial<Record<"annual" | "quarterly", Partial<Record<StatementKind, DataTable>>>>;

export type ShareAbout = {
  incorporated?: string;
  headquarters?: string;
  products?: string;
  management?: string;
  registrar?: string;
  pan?: string;
  website?: string;
};

export type Share = {
  id: string;
  name: string;
  slug: string;
  isin: string | null;
  sector: string;
  drhp_status: DrhpStatus;
  lot_size: number | null;
  indicative_price: number | null;
  logo_url: string | null;
  featured: boolean;
  /** Visible on the public site. */
  enabled: boolean;
  overview: string;
  financials: FinancialItem[];
  depository: string | null;
  metrics: ShareMetrics;
  statements: Statements;
  shareholding_table: DataTable | null;
  funding_table: DataTable | null;
  about: ShareAbout;
  annual_reports: Pair[];
  announcements: Pair[];
  price_events: Pair[];
  faqs: Pair[];
  created_at: string;
  updated_at: string;
};

export type PricePoint = { price: number; recorded_at: string };

export type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image_url: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EnquiryType = "share_enquiry" | "sell_esop" | "contact";

export type Lead = {
  id: string;
  created_at: string;
  enquiry_type: EnquiryType;
  name: string;
  phone: string;
  email: string | null;
  share_id: string | null;
  company_name: string | null;
  quantity: string | null;
  message: string | null;
  source: string | null;
  page_path: string | null;
  side: "buy" | "sell" | null;
};
