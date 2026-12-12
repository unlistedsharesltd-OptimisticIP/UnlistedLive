"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Link from "@/components/Link";
import { CompanyLogo } from "@/components/shares/ShareBits";
import { priceLabel } from "@/lib/format";
import { shareUrl } from "@/lib/urls";

type Hit = { name: string; slug: string; sector: string; isin: string | null; price: number | null; logo_url: string | null };

let cache: Promise<Hit[]> | null = null;
const loadShares = () =>
  (cache ??= fetch("/api/share-search")
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => {
      cache = null;
      return [];
    }));

/** Header search: type a company name, ISIN or sector to jump to an enabled share. */
export function ShareSearch({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [shares, setShares] = useState<Hit[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  // Close when clicking outside.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const q = query.trim().toLowerCase();
  const hits = q
    ? shares
        .filter((s) => s.name.toLowerCase().includes(q) || (s.isin ?? "").toLowerCase().includes(q) || s.sector.toLowerCase().includes(q))
        .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
        .slice(0, 8)
    : [];

  const go = (hit: Hit) => {
    setOpen(false);
    setQuery("");
    onNavigate?.();
    router.push(shareUrl(hit.slug));
  };

  return (
    <div ref={box} className="relative w-full">
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        role="combobox"
        aria-label="Search for a company"
        aria-expanded={open && q.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder="Search for a company"
        value={query}
        onFocus={() => {
          loadShares().then(setShares);
          setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && hits[active]) {
            e.preventDefault();
            go(hits[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-10 w-full rounded-full border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-brand focus:bg-surface"
      />
      {open && q && (
        <ul id={listId} role="listbox" className="absolute left-0 top-full z-50 mt-2 w-[min(28rem,calc(100vw-3rem))] max-h-96 overflow-y-auto rounded-2xl border border-border bg-surface p-1 shadow-xl">
          {hits.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted">{shares.length ? "No matching company." : "Loading…"}</li>
          ) : (
            hits.map((h, i) => (
              <li key={h.slug} role="option" aria-selected={i === active}>
                <Link
                  href={shareUrl(h.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    go(h);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 ${i === active ? "bg-brand-light" : ""}`}
                >
                  <CompanyLogo share={h} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{h.name}</span>
                    <span className="block truncate text-xs text-muted">{h.sector}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-brand">{priceLabel(h.price)}</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
