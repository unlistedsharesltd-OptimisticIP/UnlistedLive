"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { updatePrices, type PriceUpdateResult } from "@/lib/actions/admin";
import { formatINR, priceLabel } from "@/lib/format";
import { num } from "@/lib/table";
import { parsePaste, type DatedEntry } from "@/lib/price-paste";

export type PriceRow = {
  id: string;
  name: string;
  slug: string;
  isin: string | null;
  sector: string;
  price: number;
  previousPrice: number | null;
  /** Computed on the server, e.g. "Today, 10:30 am" / "2 days ago". */
  updatedText: string;
  /** Not updated on today's IST date. */
  stale: boolean;
  /** Visible on the public site. */
  enabled: boolean;
};

const BIG_MOVE = 20; // % change that gets a "double-check" warning
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function PriceBoard({ rows }: { rows: PriceRow[] }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [onlyStale, setOnlyStale] = useState(false);
  const [paste, setPaste] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [dated, setDated] = useState<DatedEntry[]>([]);
  const [result, setResult] = useState<PriceUpdateResult | null>(null);
  const [pending, start] = useTransition();
  const today = todayIST();
  const [date, setDate] = useState(today);
  const historic = date !== today;
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const changes = useMemo(
    () =>
      rows
        .map((r) => ({ row: r, next: num(values[r.id] ?? "") }))
        .filter((c): c is { row: PriceRow; next: number } => c.next !== null && c.next > 0 && (historic || c.next !== c.row.price)),
    [rows, values, historic],
  );
  const invalid = rows.filter((r) => (values[r.id] ?? "").trim() !== "" && (num(values[r.id]) ?? 0) <= 0);
  const staleCount = rows.filter((r) => r.stale).length;

  const shown = rows.filter((r) => {
    const q = query.trim().toLowerCase();
    const matches = !q || r.name.toLowerCase().includes(q) || (r.isin ?? "").toLowerCase().includes(q) || r.sector.toLowerCase().includes(q);
    return matches && (!onlyStale || r.stale || values[r.id]);
  });

  const focusNext = (id: string) => {
    const i = shown.findIndex((r) => r.id === id);
    const next = shown[i + 1];
    if (next) {
      inputs.current[next.id]?.focus();
      inputs.current[next.id]?.select();
    }
  };

  const list = (lines: string[]) => `${lines.slice(0, 5).join(" · ")}${lines.length > 5 ? " …" : ""}`;
  const applyPaste = () => {
    const { values: v, dated: d, unmatched, badDates } = parsePaste(paste, rows, today);
    setValues((cur) => ({ ...cur, ...v }));
    setDated(d);
    const n = Object.keys(v).length;
    const notes = [
      n ? `Filled ${n} price${n === 1 ? "" : "s"} in the table.` : "",
      d.length ? `${d.length} dated price${d.length === 1 ? "" : "s"} ready below.` : "",
      !n && !d.length ? "No prices found." : "",
      unmatched.length ? `Not matched: ${list(unmatched)}` : "",
      badDates.length ? `Invalid or future date: ${list(badDates)}` : "",
    ];
    setPasteNote(notes.filter(Boolean).join(" "));
    if (n || d.length) setPaste("");
  };

  /** Saves dated rows one date at a time, oldest first, so the newest date ends up as the current price. */
  const saveDated = () =>
    start(async () => {
      const byDate = new Map<string, DatedEntry[]>();
      for (const e of dated) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
      let saved = 0;
      const errors: string[] = [];
      for (const [day, entries] of [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        const res = await updatePrices(entries.map((e) => ({ id: e.id, price: e.price })), day);
        saved += res.updated.length;
        errors.push(...res.errors);
        if (!res.ok && !res.updated.length && !res.errors.length) errors.push(`${day}: ${res.message}`);
      }
      setResult({
        ok: errors.length === 0,
        message: `Saved ${saved} dated price${saved === 1 ? "" : "s"} across ${byDate.size} date${byDate.size === 1 ? "" : "s"}. The price charts are updated.`,
        errors,
        updated: [],
      });
      if (saved) {
        setDated([]);
        setPasteNote(null);
        router.refresh();
      }
    });

  const save = () => {
    const big = changes.filter((c) => c.row.price > 0 && Math.abs(((c.next - c.row.price) / c.row.price) * 100) >= BIG_MOVE);
    if (big.length && !confirm(`${big.length} price${big.length === 1 ? " moves" : "s move"} by ${BIG_MOVE}% or more:\n\n${big.map((c) => `${c.row.name}: ${formatINR(c.row.price)} → ${formatINR(c.next)}`).join("\n")}\n\nSave anyway?`)) {
      return;
    }
    start(async () => {
      const res = await updatePrices(changes.map((c) => ({ id: c.row.id, price: c.next })), date);
      setResult(res);
      if (res.updated.length) {
        setValues((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => !res.updated.includes(id))));
        router.refresh();
      }
    });
  };

  return (
    <div className="pb-24">
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <label htmlFor="price-date" className="text-sm font-semibold">Price date</label>
        <input
          id="price-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value || today)}
          className="input w-auto"
        />
        {historic ? (
          <>
            <button type="button" onClick={() => setDate(today)} className="text-sm font-semibold text-brand">
              Back to today
            </button>
            <p className="w-full text-sm text-warning-fg">
              Saving historic prices for {new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { dateStyle: "medium" })}.
              They are added to the price chart and replace any price already saved on that day. The current price
              only changes if no later price exists.
            </p>
          </>
        ) : (
          <span className="text-sm text-muted">Today. Pick an earlier date to add historic prices to the chart.</span>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, ISIN or sector"
          aria-label="Search shares"
          className="input max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyStale} onChange={(e) => setOnlyStale(e.target.checked)} className="h-4 w-4" />
          Only show not updated today ({staleCount})
        </label>
      </div>

      <details className="card mb-4 p-4">
        <summary className="cursor-pointer text-sm font-semibold">Paste prices from a spreadsheet</summary>
        <p className="mt-2 text-xs text-muted">
          Columns: share name, ISIN or URL slug, then the price, then an optional <strong>date</strong>. Copy them
          from Excel/Sheets and paste below. Rows without a date fill the table for the Price date above. Rows with a
          date are saved for that day, and one share can have many dates (e.g. a price history). Dates like
          2026-11-15, 15/11/2026 or 15 Nov 2026 work; the day comes before the month.
        </p>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={4}
          placeholder={"Sample Fintech Ltd\t860\nINE000S02019\t365.5\nSample Fintech Ltd\t845\t15/11/2026"}
          className="input mt-2 font-mono text-xs"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={applyPaste} disabled={!paste.trim()} className="btn-outline">
            Fill prices
          </button>
          {pasteNote && <p className="text-sm text-muted">{pasteNote}</p>}
        </div>

        {dated.length > 0 && (
          <div className="mt-4 rounded-xl border border-border p-3">
            <p className="text-sm font-semibold">
              {dated.length} dated price{dated.length === 1 ? "" : "s"} to save
            </p>
            <p className="text-xs text-muted">
              Each replaces any price already saved for that share on that day. A share&apos;s current price changes only
              if its date is the newest one saved.
            </p>
            <div className="mt-2 max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-1 font-medium">Share</th>
                    <th className="py-1 font-medium">Date</th>
                    <th className="py-1 text-right font-medium">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {dated.map((e) => (
                    <tr key={`${e.id}|${e.date}`} className="border-t border-border">
                      <td className="py-1">{e.name}</td>
                      <td className="py-1 tabular-nums">
                        {new Date(`${e.date}T12:00:00+05:30`).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                        {e.date === today && <span className="ml-1 text-xs text-muted">(today)</span>}
                      </td>
                      <td className="py-1 text-right tabular-nums">{formatINR(e.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={saveDated} disabled={pending} className="btn-primary">
                {pending ? "Saving…" : `Save ${dated.length} dated price${dated.length === 1 ? "" : "s"}`}
              </button>
              <button type="button" onClick={() => setDated([])} disabled={pending} className="btn-outline">
                Discard
              </button>
            </div>
          </div>
        )}
      </details>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-b border-border text-left text-muted">
            <tr>
              <th className="sticky left-0 z-10 bg-surface p-3 font-medium">Share</th>
              <th className="p-3 text-right font-medium">Current price</th>
              <th className="p-3 font-medium">Last updated</th>
              <th className="p-3 font-medium">New price (₹)</th>
              <th className="p-3 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const raw = values[r.id] ?? "";
              const next = num(raw);
              const pct = next !== null && next > 0 && r.price > 0 ? ((next - r.price) / r.price) * 100 : null;
              const changed = next !== null && next > 0 && (historic || next !== r.price);
              const big = pct !== null && Math.abs(pct) >= BIG_MOVE;
              const bad = raw.trim() !== "" && (next === null || next <= 0);
              return (
                <tr key={r.id} className={`border-b border-border last:border-0 ${changed ? "bg-brand-light/40" : ""}`}>
                  <td className="sticky left-0 z-10 bg-surface p-3">
                    <Link href={`/admin/shares/${r.id}`} className="font-semibold hover:text-brand">
                      {r.name}
                    </Link>
                    {!r.enabled && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-muted">Hidden</span>}
                    <p className="text-xs text-muted">
                      {r.sector}
                      {r.isin && ` · ${r.isin}`}
                    </p>
                  </td>
                  <td className="p-3 text-right font-semibold tabular-nums">
                    {priceLabel(r.price)}
                    {r.previousPrice !== null && r.previousPrice !== r.price && (
                      <span className={`block text-xs font-normal ${r.price > r.previousPrice ? "text-accent-dark" : "text-red-600"}`}>
                        {r.price > r.previousPrice ? "▲" : "▼"} {(Math.abs((r.price - r.previousPrice) / r.previousPrice) * 100).toFixed(1)}% last change
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex items-center gap-1.5 ${r.stale ? "text-warning-fg" : "text-muted"}`}>
                      <span className={`h-2 w-2 rounded-full ${r.stale ? "bg-amber-500" : "bg-accent"}`} aria-hidden />
                      {r.updatedText}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      ref={(el) => {
                        inputs.current[r.id] = el;
                      }}
                      inputMode="decimal"
                      aria-label={`New price for ${r.name}`}
                      placeholder={r.price > 0 ? String(r.price) : "Not set"}
                      value={raw}
                      onChange={(e) => setValues((cur) => ({ ...cur, [r.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          focusNext(r.id);
                        }
                        if (e.key === "Escape") setValues((cur) => ({ ...cur, [r.id]: "" }));
                      }}
                      className={`input w-32 tabular-nums ${bad ? "border-red-400" : big ? "border-amber-400" : ""}`}
                    />
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {bad ? (
                      <span className="text-xs text-red-600">Not a price</span>
                    ) : changed && pct === null ? (
                      <span className="text-xs font-semibold text-brand">First price</span>
                    ) : changed ? (
                      <span className={`font-semibold ${pct! >= 0 ? "text-accent-dark" : "text-red-600"}`}>
                        {pct! >= 0 ? "▲" : "▼"} {Math.abs(pct!).toFixed(2)}%
                        {big && <span className="block text-xs font-normal text-warning-fg">Large move, double-check</span>}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted">No shares match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {result && (
        <div role="status" className={`mt-4 rounded-xl p-3 text-sm ${result.ok ? "bg-accent/10 text-accent-dark" : "bg-red-50 text-red-700"}`}>
          <p className="font-semibold">{result.message}</p>
          {result.errors.length > 0 && <ul className="mt-1 list-disc pl-5">{result.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        </div>
      )}

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:left-56">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {changes.length === 0 ? (
              <span className="text-muted">No changes yet. Type a new price in any row.</span>
            ) : (
              <>
                <strong>{changes.length}</strong> price{changes.length === 1 ? "" : "s"} ready to save
              </>
            )}
            {invalid.length > 0 && <span className="ml-2 text-red-600">· {invalid.length} invalid (ignored)</span>}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setValues({})} disabled={pending || Object.keys(values).length === 0} className="btn-outline">
              Clear
            </button>
            <button type="button" onClick={save} disabled={pending || changes.length === 0} className="btn-primary px-6">
              {pending ? "Saving…" : `${historic ? "Save historic" : "Save all"}${changes.length ? ` (${changes.length})` : ""}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
