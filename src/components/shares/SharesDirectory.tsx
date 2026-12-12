"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { DRHP_STATUSES } from "@/config/site";
import type { Share } from "@/lib/types";
import { ShareCard } from "./ShareBits";

const noSubscribe = () => () => {};

export function SharesDirectory({ shares }: { shares: Share[] }) {
  const [typedQuery, setQuery] = useState<string | null>(null);
  const [chosenSector, setSector] = useState<string | null>(null);
  const [drhp, setDrhp] = useState("");
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const sectors = useMemo(() => [...new Set(shares.map((s) => s.sector))].sort(), [shares]);

  // Sector links from share pages arrive as /shares?sector=Energy; the user's own choice wins.
  const urlSector = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("sector") ?? "",
    () => "",
  );
  const sector = chosenSector ?? (sectors.includes(urlSector) ? urlSector : "");
  // Search results links (/shares?q=tata, from the site's search schema) pre-fill the search box.
  const urlQuery = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("q") ?? "",
    () => "",
  );
  const query = typedQuery ?? urlQuery;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shares.filter(
      (s) =>
        (!q || s.name.toLowerCase().includes(q) || (s.isin ?? "").toLowerCase().includes(q)) &&
        (!sector || s.sector === sector) &&
        (!drhp || s.drhp_status === drhp) &&
        (!featuredOnly || s.featured),
    );
  }, [shares, query, sector, drhp, featuredOnly]);

  return (
    <div>
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <input
          type="search"
          placeholder="Search by company name or ISIN"
          aria-label="Search shares"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input"
        />
        <select aria-label="Filter by sector" value={sector} onChange={(e) => setSector(e.target.value)} className="input">
          <option value="">All sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Filter by DRHP status" value={drhp} onChange={(e) => setDrhp(e.target.value)} className="input">
          <option value="">All DRHP statuses</option>
          {DRHP_STATUSES.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-border px-3 py-2 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light has-[:checked]:text-brand">
          <input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
          Featured only
        </label>
      </div>

      <p className="mb-4 text-sm text-muted">
        Showing {results.length} of {shares.length} shares
      </p>

      {results.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((s) => (
            <ShareCard key={s.id} share={s} />
          ))}
        </div>
      ) : (
        <p className="card p-6 text-muted">No shares match your search.</p>
      )}
    </div>
  );
}
