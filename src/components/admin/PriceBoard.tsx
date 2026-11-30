"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { updatePrices, type PriceUpdateResult } from "@/lib/actions/admin";
import { formatINR, priceLabel } from "@/lib/format";
import { num } from "@/lib/table";
import { parsePaste } from "@/lib/price-paste";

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

export function PriceBoard({ rows }: { rows: PriceRow[] }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [onlyStale, setOnlyStale] = useState(false);
  const [paste, setPaste] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [result, setResult] = useState<PriceUpdateResult | null>(null);
  const [pending, start] = useTransition();
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const changes = useMemo(
    () =>
      rows
        .map((r) => ({ row: r, next: num(values[r.id] ?? "") }))
        .filter((c): c is { row: PriceRow; next: number } => c.next !== null && c.next > 0 && c.next !== c.row.price),
    [rows, values],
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

  const applyPaste = () => {
    const { values: v, unmatched } = parsePaste(paste, rows);
    setValues((cur) => ({ ...cur, ...v }));
    const n = Object.keys(v).length;
    setPasteNote(
      `Filled ${n} price${n === 1 ? "" : "s"}.` + (unmatched.length ? ` Not matched: ${unmatched.slice(0, 5).join(" · ")}${unmatched.length > 5 ? " …" : ""}` : ""),
    );
    if (n) setPaste("");
  };

  const save = () => {
    const big = changes.filter((c) => c.row.price > 0 && Math.abs(((c.next - c.row.price) / c.row.price) * 100) >= BIG_MOVE);
    if (big.length && !confirm(`${big.length} price${big.length === 1 ? " moves" : "s move"} by ${BIG_MOVE}% or more:\n\n${big.map((c) => `${c.row.name}: ${formatINR(c.row.price)} → ${formatINR(c.next)}`).join("\n")}\n\nSave anyway?`)) {
      return;
    }
    start(async () => {
      const res = await updatePrices(changes.map((c) => ({ id: c.row.id, price: c.next })));
      setResult(res);
      if (res.updated.length) {
        setValues((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => !res.updated.includes(id))));
        router.refresh();
      }
    });
  };

  return (
    <div className="pb-24">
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
          Two columns: share name, ISIN or URL slug, then the new price. Copy them from Excel/Sheets and paste below.
        </p>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={4}
          placeholder={"Sample Fintech Ltd\t860\nINE000S02019\t365.5"}
          className="input mt-2 font-mono text-xs"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={applyPaste} disabled={!paste.trim()} className="btn-outline">
            Fill prices
          </button>
          {pasteNote && <p className="text-sm text-muted">{pasteNote}</p>}
        </div>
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
              const changed = next !== null && next > 0 && next !== r.price;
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
              {pending ? "Saving…" : `Save all${changes.length ? ` (${changes.length})` : ""}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
