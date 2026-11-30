"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setSharesEnabled } from "@/lib/actions/admin";
import { drhpLabel, formatDate, priceLabel } from "@/lib/format";
import type { Share } from "@/lib/types";

export type ShareListRow = Pick<
  Share,
  "id" | "name" | "slug" | "sector" | "drhp_status" | "indicative_price" | "featured" | "enabled" | "updated_at"
>;

type Status = "all" | "enabled" | "disabled";

export function SharesTable({ shares }: { shares: ShareListRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const shown = shares.filter(
    (s) =>
      (status === "all" || (status === "enabled") === s.enabled) &&
      (!q || s.name.toLowerCase().includes(q) || s.sector.toLowerCase().includes(q)),
  );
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
          </div>
        )}
        {message && <p role="status" className="text-sm text-muted">{message}</p>}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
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
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Sector</th>
              <th className="p-3 font-medium">DRHP</th>
              <th className="p-3 text-right font-medium">Price</th>
              <th className="p-3 font-medium">Featured</th>
              <th className="p-3 font-medium">Updated</th>
              <th className="p-3 font-medium">On website</th>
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
                <td className="p-3">{s.featured ? "Yes" : "—"}</td>
                <td className="p-3 text-muted">{formatDate(s.updated_at)}</td>
                <td className="p-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={s.enabled}
                    aria-label={`${s.enabled ? "Disable" : "Enable"} ${s.name}`}
                    disabled={pending}
                    onClick={() => apply([s.id], !s.enabled)}
                    className={`inline-flex items-center gap-2 rounded-full px-1 py-1 pr-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      s.enabled ? "bg-accent/15 text-accent-dark" : "bg-slate-100 text-muted"
                    }`}
                  >
                    <span className={`relative h-5 w-9 rounded-full transition-colors ${s.enabled ? "bg-accent" : "bg-slate-300"}`}>
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${s.enabled ? "left-[1.125rem]" : "left-0.5"}`}
                      />
                    </span>
                    {s.enabled ? "Enabled" : "Disabled"}
                  </button>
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
