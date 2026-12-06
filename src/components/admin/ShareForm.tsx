"use client";

import { useActionState, useState } from "react";
import { saveShare, type ActionState } from "@/lib/actions/admin";
import { DRHP_STATUSES } from "@/config/site";
import { tableToText } from "@/lib/table";
import { FileUpload } from "./FileUpload";
import type { FinancialItem, Pair, Share, ShareAbout, ShareMetrics, StatementKind } from "@/lib/types";

type Row = { a: string; b: string; c?: string };

function RowsEditor({
  title,
  rows,
  setRows,
  aLabel,
  bLabel,
  multiline = false,
  upload,
  cLabel,
}: {
  title: string;
  rows: Row[];
  setRows: (r: Row[]) => void;
  aLabel: string;
  bLabel: string;
  multiline?: boolean;
  /** Adds an Upload button to each row that fills the second field with the uploaded file's URL. */
  upload?: { accept: string; folder: string };
  /** Optional third field (e.g. a news link). */
  cLabel?: string;
}) {
  const update = (i: number, key: keyof Row, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  return (
    <fieldset className="space-y-2">
      <legend className="label">{title}</legend>
      {rows.map((r, i) => (
        <div key={i} className={multiline ? "flex gap-2 rounded-xl border border-border p-2" : "flex gap-2"}>
          {multiline ? (
            <div className="flex-1 space-y-2">
              <input aria-label={aLabel} placeholder={aLabel} value={r.a} onChange={(e) => update(i, "a", e.target.value)} className="input" />
              <textarea aria-label={bLabel} placeholder={bLabel} rows={2} value={r.b} onChange={(e) => update(i, "b", e.target.value)} className="input" />
            </div>
          ) : (
            <>
              <input aria-label={aLabel} placeholder={aLabel} value={r.a} onChange={(e) => update(i, "a", e.target.value)} className="input" />
              <input aria-label={bLabel} placeholder={bLabel} value={r.b} onChange={(e) => update(i, "b", e.target.value)} className="input" />
              {upload && <FileUpload accept={upload.accept} folder={upload.folder} onUploaded={(url) => update(i, "b", url)} />}
              {cLabel && (
                <input aria-label={cLabel} placeholder={cLabel} type="url" value={r.c ?? ""} onChange={(e) => update(i, "c", e.target.value)} className="input" />
              )}
            </>
          )}
          <button type="button" aria-label="Remove row" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="btn-outline px-3">
            ×
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setRows([...rows, { a: "", b: "" }])} className="text-sm font-semibold text-brand">
        + Add row
      </button>
    </fieldset>
  );
}

const METRIC_FIELDS: [keyof ShareMetrics, string][] = [
  ["face_value", "Face value (₹)"],
  ["book_value", "Book value / share (₹)"],
  ["shares_outstanding", "Outstanding shares"],
  ["eps_ttm", "EPS TTM (₹)"],
  ["dividend_per_share", "Dividend / share (₹)"],
  ["revenue_cr", "Revenue TTM (₹ Cr)"],
  ["debt_equity", "Debt / Equity"],
  ["roe", "RoE (%)"],
  ["roa", "RoA (%)"],
  ["low_52w", "52-week low (₹)"],
  ["high_52w", "52-week high (₹)"],
];
const ABOUT_FIELDS: [Exclude<keyof ShareAbout, "products" | "management">, string][] = [
  ["incorporated", "Incorporated (year)"],
  ["headquarters", "Headquarters / registered office"],
  ["registrar", "Registrar & transfer agent (RTA)"],
  ["pan", "PAN"],
  ["website", "Website"],
];
const STATEMENTS: [StatementKind, string][] = [
  ["income", "Income statement (P&L)"],
  ["balance", "Balance sheet"],
  ["cashflow", "Cash flow"],
];
const PASTE_HINT = "Copy cells from Excel or Google Sheets (header row included) and paste here.";
const STATEMENT_EXAMPLE = ["Particulars\tFY23\tFY24\tFY25", "Revenue\t9\t7\t4.3", "EBITDA\t-49\t-54\t-41.7"].join("\n");
const SHAREHOLDING_EXAMPLE = ["Category\tFY26\tFY25", "Promoters\t48.5\t50.1", "Institutional\t36\t34.2"].join("\n");
const FUNDING_EXAMPLE = "Period\tInstrument / round\tAmount (₹ Cr)\tPrice/share (₹)\tNote";

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <details className="rounded-xl border border-border p-4 open:bg-background/50">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </details>
  );
}

export function ShareForm({ share }: { share?: Share }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveShare, null);
  const [financials, setFinancials] = useState<Row[]>(
    share?.financials.map((f) => ({ a: f.label, b: f.value })) ?? [{ a: "Revenue (FY25)", b: "" }, { a: "PAT (FY25)", b: "" }],
  );
  const toRows = (pairs: Pair[] | undefined) => (pairs ?? []).map((p) => ({ a: p.label, b: p.value, c: p.url ?? "" }));
  const [events, setEvents] = useState<Row[]>(toRows(share?.price_events));
  const [announcements, setAnnouncements] = useState<Row[]>(toRows(share?.announcements));
  const [reports, setReports] = useState<Row[]>(toRows(share?.annual_reports));
  const [faqs, setFaqs] = useState<Row[]>(toRows(share?.faqs));
  const [logoUrl, setLogoUrl] = useState(share?.logo_url ?? "");

  const financialsJson = JSON.stringify(
    financials.filter((r) => r.a.trim()).map<FinancialItem>((r) => ({ label: r.a.trim(), value: r.b.trim() })),
  );
  const pairsJson = (rows: Row[]) =>
    JSON.stringify(
      rows
        .filter((r) => r.a.trim() && r.b.trim())
        .map<Pair>((r) => ({ label: r.a.trim(), value: r.b.trim(), ...(r.c?.trim() ? { url: r.c.trim() } : {}) })),
    );
  const metrics: ShareMetrics = share?.metrics ?? {};
  const about: ShareAbout = share?.about ?? {};

  return (
    <form action={action} className="card max-w-3xl space-y-5 p-5">
      {share && <input type="hidden" name="id" value={share.id} />}
      <input type="hidden" name="financials" value={financialsJson} />
      <input type="hidden" name="price_events" value={pairsJson(events)} />
      <input type="hidden" name="announcements" value={pairsJson(announcements)} />
      <input type="hidden" name="annual_reports" value={pairsJson(reports)} />
      <input type="hidden" name="faqs" value={pairsJson(faqs)} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Company name *</label>
          <input id="name" name="name" required defaultValue={share?.name} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="slug">URL slug</label>
          <input id="slug" name="slug" defaultValue={share?.slug} placeholder="auto from name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="isin">ISIN</label>
          <input id="isin" name="isin" defaultValue={share?.isin ?? ""} className="input font-mono" />
        </div>
        <div>
          <label className="label" htmlFor="sector">Sector *</label>
          <input id="sector" name="sector" required defaultValue={share?.sector} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="drhp_status">DRHP status</label>
          <select id="drhp_status" name="drhp_status" defaultValue={share?.drhp_status ?? "not_filed"} className="input">
            {DRHP_STATUSES.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="lot_size">Lot size</label>
          <input id="lot_size" name="lot_size" type="number" min={1} step={1} defaultValue={share ? (share.lot_size ?? "") : 1} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="indicative_price">Indicative price (₹)</label>
          <input
            id="indicative_price"
            name="indicative_price"
            type="number"
            min={0}
            step="0.01"
            defaultValue={share?.indicative_price ?? ""}
            className="input"
          />
          <p className="mt-1 text-xs text-muted">Changing the price adds a dated point to the public price chart. Leave blank to show “Price on request”.</p>
        </div>
        <div>
          <label className="label" htmlFor="logo_url">Logo URL</label>
          <div className="flex items-start gap-2">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- preview of an arbitrary logo URL
              <img src={logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain" />
            )}
            <input id="logo_url" name="logo_url" type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} className="input" />
            <FileUpload accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" folder="logos" onUploaded={setLogoUrl} />
          </div>
          <p className="mt-1 text-xs text-muted">Paste a link or upload a picture (PNG, JPG, WebP or SVG). Square images look best.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          {/* Unchecked boxes aren't submitted; the hidden "false" comes first so a checked box wins. */}
          <input type="hidden" name="enabled" value="false" />
          <input type="checkbox" name="enabled" value="true" defaultChecked={share?.enabled ?? true} className="h-4 w-4" />
          Enabled (visible on the website)
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="featured" defaultChecked={share?.featured} className="h-4 w-4" />
          Featured on home page
        </label>
      </div>

      <div>
        <label className="label" htmlFor="overview">Company overview</label>
        <textarea id="overview" name="overview" rows={5} defaultValue={share?.overview} className="input" />
      </div>

      <RowsEditor title="Key financials" rows={financials} setRows={setFinancials} aLabel="Label (e.g. Revenue FY25)" bLabel="Value (e.g. ₹1,200 Cr)" />

      <div>
        <label className="label" htmlFor="depository">Depository</label>
        <select id="depository" name="depository" defaultValue={share?.depository ?? ""} className="input sm:max-w-xs">
          <option value="">Not specified</option>
          <option value="NSDL">NSDL</option>
          <option value="CDSL">CDSL</option>
          <option value="NSDL & CDSL">NSDL &amp; CDSL</option>
        </select>
      </div>

      <Group title="Key indicators" hint="Market cap, P/E, P/B, P/S, dividend yield, 52-week range and 1-year return are calculated automatically.">
        <div className="grid gap-3 sm:grid-cols-3">
          {METRIC_FIELDS.map(([key, label]) => (
            <div key={key}>
              <label className="label" htmlFor={`metric_${key}`}>{label}</label>
              <input id={`metric_${key}`} name={`metric_${key}`} inputMode="decimal" defaultValue={metrics[key] ?? ""} className="input" />
            </div>
          ))}
        </div>
      </Group>

      <Group title="Financial statements" hint={PASTE_HINT}>
        {(["annual", "quarterly"] as const).map((period) => (
          <div key={period} className="space-y-3">
            <p className="text-sm font-semibold capitalize">{period}</p>
            {STATEMENTS.map(([kind, label]) => (
              <div key={kind}>
                <label className="label" htmlFor={`stmt_${period}_${kind}`}>{label}</label>
                <textarea
                  id={`stmt_${period}_${kind}`}
                  name={`stmt_${period}_${kind}`}
                  rows={4}
                  defaultValue={tableToText(share?.statements?.[period]?.[kind])}
                  placeholder={kind === "income" ? STATEMENT_EXAMPLE : ""}
                  className="input font-mono text-xs"
                />
              </div>
            ))}
          </div>
        ))}
      </Group>

      <Group title="Shareholding pattern" hint={`${PASTE_HINT} Rows are categories, columns are periods (e.g. FY26, FY25), values in %.`}>
        <textarea
          name="shareholding_table"
          rows={6}
          defaultValue={tableToText(share?.shareholding_table)}
          placeholder={SHAREHOLDING_EXAMPLE}
          className="input font-mono text-xs"
        />
      </Group>

      <Group title="Funding & allotment history" hint={`${PASTE_HINT} Suggested columns: Period, Instrument / round, Amount (₹ Cr), Price/share (₹), Note.`}>
        <textarea
          name="funding_table"
          rows={6}
          defaultValue={tableToText(share?.funding_table)}
          placeholder={FUNDING_EXAMPLE}
          className="input font-mono text-xs"
        />
      </Group>

      <Group title="About the company">
        <div className="grid gap-3 sm:grid-cols-2">
          {ABOUT_FIELDS.map(([key, label]) => (
            <div key={key}>
              <label className="label" htmlFor={`about_${key}`}>{label}</label>
              <input id={`about_${key}`} name={`about_${key}`} defaultValue={about[key] ?? ""} className="input" />
            </div>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="about_products">Products &amp; services</label>
          <textarea id="about_products" name="about_products" rows={3} defaultValue={about.products ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="about_management">Management &amp; board</label>
          <textarea id="about_management" name="about_management" rows={3} defaultValue={about.management ?? ""} className="input" />
        </div>
        <RowsEditor
          title="Annual reports"
          rows={reports}
          setRows={setReports}
          aLabel="Year (e.g. FY25)"
          bLabel="Link (https://...) or upload a PDF / Excel file"
          upload={{ accept: ".pdf,.xls,.xlsx,.csv,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv", folder: "reports" }}
        />
      </Group>

      <Group title="Chart events, news & FAQs">
        <RowsEditor title="Price chart events (shown as circles)" rows={events} setRows={setEvents} aLabel="Date (YYYY-MM-DD)" bLabel="Event, e.g. Series D funding" />
        <RowsEditor
          title="News & announcements (newest first)"
          rows={announcements}
          setRows={setAnnouncements}
          aLabel="Date, e.g. 12 Nov 2026"
          bLabel="Headline"
          cLabel="Link to the news (optional, https://...)"
        />
        <RowsEditor title="Extra FAQs (12 standard FAQs are generated automatically)" rows={faqs} setRows={setFaqs} aLabel="Question" bLabel="Answer" multiline />
      </Group>

      {state && !state.ok && <p className="text-sm text-red-600" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : share ? "Save changes" : "Create share"}
      </button>
    </form>
  );
}
