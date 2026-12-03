"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setSharesEnabled, setSharesFeatured } from "@/lib/actions/admin";
import { drhpLabel, formatDate, priceLabel } from "@/lib/format";
import type { Share } from "@/lib/types";

export type ShareListRow = Pick<
  Share,
  "id" | "name" | "slug" | "sector" | "drhp_status" | "indicative_price" | "featured" | "enabled" | "updated_at"
>;

type Status = "all" | "enabled" | "disabled";

type SortKey = "name" | "sector" | "drhp" | "price" | "featured" | "updated" | "enabled";
type Sort = { key: SortKey; dir: "asc" | "desc" };

// Sort value per column; null (e.g. no price) always sorts last.
const SORT_VALUE: Record<SortKey, (s: ShareListRow) => string | number | null> = {
  name: (s) => s.name,
  sector: (s) => s.sector || null,
  drhp: (s) => drhpLabel(s.drhp_status),
  price: (s) => (s.indicative_price && s.indicative_price > 0 ? s.indicative_price : null),
  featured: (s) => (s.featured ? 1 : 0),
  updated: (s) => Date.parse(s.updated_at),
  enabled: (s) => (s.enabled ? 1 : 0),
};
const TEXT_KEYS: SortKey[] = ["name", "sector", "drhp"];

function compare(a: ShareListRow, b: ShareListRow, { key, dir }: Sort) {
  const va = SORT_VALUE[key](a);
  const vb = SORT_VALUE[key](b);
  if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
  const d = typeof va === "string" ? va.localeCompare(String(vb), "en", { numeric: true, sensitivity: "base" }) : va - (vb as number);
  return dir === "asc" ? d : -d;
}

/** Column heading with ▲▼ arrows: A–Z / Z–A for text, low → high / high → low for numbers. */
function SortTh({ label, k, sort, onSort, right }: { label: string; k: SortKey; sort: Sort | null; onSort: (k: SortKey) => void; right?: boolean }) {
  const active = sort?.key === k;
  const text = TEXT_KEYS.includes(k);
  const next = active && sort.dir === "asc" ? (text ? "Z to A" : "high to low") : text ? "A to Z" : "low to high";
  return (
    <th className={`p-3 font-medium ${right ? "text-right" : ""}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(k)}
        title={`Sort ${next}`}
        className={`inline-flex items-center gap-1.5 hover:text-foreground ${active ? "text-foreground" : ""}`}
      >
        {label}
        <span className="flex flex-col text-[9px] leading-[9px]" aria-hidden>
          <span className={active && sort.dir === "asc" ? "text-brand" : "opacity-35"}>▲</span>
          <span className={active && sort.dir === "desc" ? "text-brand" : "opacity-35"}>▼</span>
        </span>
      </button>
    </th>
  );
}

/** On/off switch used for the On website and Featured columns. */
function Switch({ on, onLabel, offLabel, label, disabled, onToggle }: {
  on: boolean;
  onLabel: string;
  offLabel: string;
  label: string;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-1 py-1 pr-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
        on ? "bg-accent/15 text-accent-dark" : "bg-slate-100 text-muted"
      }`}
    >
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[1.125rem]" : "left-0.5"}`} />
      </span>
      {on ? onLabel : offLabel}
    </button>
  );
}

export function SharesTable({ shares }: { shares: ShareListRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const filtered = shares.filter(
    (s) =>
      (status === "all" || (status === "enabled") === s.enabled) &&
      (!q || s.name.toLowerCase().includes(q) || s.sector.toLowerCase().includes(q)),
  );
  const shown = sort ? [...filtered].sort((a, b) => compare(a, b, sort)) : filtered;
  const onSort = (key: SortKey) => setSort((cur) => ({ key, dir: cur?.key === key && cur.dir === "asc" ? "desc" : "asc" }));
  const enabledCount = shares.filter((s) => s.enabled).length;
  const allShownSelected = shown.length > 0 && shown.every((s) => selected.has(s.id));

  const apply = (ids: string[], enabled: boolean) =>
    start(async () => {
      const res = await setSharesEnabled(ids, enabled);
      setMessage(res.message);
      if (res.ok) {
        setSelected(new Set());
        router.refresh();
      }
    });

  const feature = (ids: string[], featured: boolean, clearSelection = false) =>
    start(async () => {
      const res = await setSharesFeatured(ids, featured);
      setMessage(res.message);
      if (res.ok) {
        if (clearSelection) setSelected(new Set());
        router.refresh();
      }
    });

  const toggleSelect = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or sector"
          aria-label="Search shares"
          className="input max-w-xs"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value as Status)} aria-label="Filter by status" className="input w-auto">
          <option value="all">All ({shares.length})</option>
          <option value="enabled">Enabled ({enabledCount})</option>
          <option value="disabled">Disabled ({shares.length - enabledCount})</option>
        </select>
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">{selected.size} selected</span>
            <button type="button" disabled={pending} onClick={() => apply([...selected], true)} className="btn-primary px-4 py-2 text-sm">
              Enable selected
            </button>
            <button type="button" disabled={pending} onClick={() => apply([...selected], false)} className="btn-outline px-4 py-2 text-sm">
              Disable selected
            </button>
            <button type="button" disabled={pending} onClick={() => feature([...selected], true, true)} className="btn-primary px-4 py-2 text-sm">
              Feature selected
            </button>
            <button type="button" disabled={pending} onClick={() => feature([...selected], false, true)} className="btn-outline px-4 py-2 text-sm">
              Unfeature selected
            </button>
          </div>
        )}
        {message && <p role="status" className="text-sm text-muted">{message}</p>}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="w-10 p-3">
                <input
                  type="checkbox"
                  aria-label="Select all shown"
                  checked={allShownSelected}
                  onChange={() =>
                    setSelected((cur) => {
                      const next = new Set(cur);
                      for (const s of shown) {
                        if (allShownSelected) next.delete(s.id);
                        else next.add(s.id);
                      }
                      return next;
                    })
                  }
                  className="h-4 w-4"
                />
              </th>
              <SortTh label="Name" k="name" sort={sort} onSort={onSort} />
              <SortTh label="Sector" k="sector" sort={sort} onSort={onSort} />
              <SortTh label="DRHP" k="drhp" sort={sort} onSort={onSort} />
              <SortTh label="Price" k="price" sort={sort} onSort={onSort} right />
              <SortTh label="Featured" k="featured" sort={sort} onSort={onSort} />
              <SortTh label="Updated" k="updated" sort={sort} onSort={onSort} />
              <SortTh label="On website" k="enabled" sort={sort} onSort={onSort} />
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id} className={`border-b border-border last:border-0 hover:bg-background ${s.enabled ? "" : "text-muted"}`}>
                <td className="p-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${s.name}`}
                    checked={selected.has(s.id)}
                    onChange={() => toggleSelect(s.id)}
                    className="h-4 w-4"
                  />
                </td>
                <td className="p-3">
                  <Link href={`/admin/shares/${s.id}`} className="font-semibold text-brand">{s.name}</Link>
                </td>
                <td className="p-3">{s.sector || "—"}</td>
                <td className="p-3">{drhpLabel(s.drhp_status)}</td>
                <td className="p-3 text-right">{priceLabel(s.indicative_price)}</td>
                <td className="p-3">
                  <Switch
                    on={s.featured}
                    onLabel="Featured"
                    offLabel="Off"
                    label={`${s.featured ? "Remove" : "Feature"} ${s.name} ${s.featured ? "from" : "on"} the home page`}
                    disabled={pending}
                    onToggle={() => feature([s.id], !s.featured)}
                  />
                </td>
                <td className="p-3 text-muted">{formatDate(s.updated_at)}</td>
                <td className="p-3">
                  <Switch
                    on={s.enabled}
                    onLabel="Enabled"
                    offLabel="Disabled"
                    label={`${s.enabled ? "Disable" : "Enable"} ${s.name}`}
                    disabled={pending}
                    onToggle={() => apply([s.id], !s.enabled)}
                  />
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-muted">No shares match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
