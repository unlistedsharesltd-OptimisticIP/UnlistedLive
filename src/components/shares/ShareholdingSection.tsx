"use client";

import { useState } from "react";
import { num, type DataTable } from "@/lib/table";

// Fixed order, never cycled: categories beyond six are folded into "Other".
const COLORS = ["#0b3d91", "#10a37f", "#d97706", "#7c3aed", "#0284c7", "#64748b"];

const SIZE = 208;
const C = SIZE / 2;
const pt = (r: number, deg: number) => `${C + r * Math.cos((deg * Math.PI) / 180)},${C - r * Math.sin((deg * Math.PI) / 180)}`;

/** Ring segment from angle a0 to a1 (degrees, anticlockwise from 3 o'clock). */
function segment(a0: number, a1: number, ro: number, ri: number) {
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${pt(ro, a0)}A${ro},${ro} 0 ${large} 0 ${pt(ro, a1)}L${pt(ri, a1)}A${ri},${ri} 0 ${large} 1 ${pt(ri, a0)}Z`;
}

/** Donut chart drawn as plain SVG; hovering or tapping a segment shows it in the middle. */
function Donut({ items }: { items: { category: string; percent: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const total = items.reduce((s, r) => s + r.percent, 0) || 1;
  const gap = items.length > 1 ? 1 : 0; // degrees between segments
  const usable = 360 - gap * items.length;
  const segs = items.map((it, i) => {
    const before = items.slice(0, i).reduce((s, r) => s + r.percent, 0);
    const a0 = (before / total) * usable + gap * i;
    return { a0, a1: a0 + Math.min(359.99, (it.percent / total) * usable) };
  });
  const hit = active !== null ? items[active] : null;

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto block" onPointerLeave={() => setActive(null)} aria-hidden>
      {segs.map((sg, i) => (
        <path
          key={items[i].category}
          d={segment(sg.a0, sg.a1, C * 0.95, C * 0.58)}
          fill={COLORS[i]}
          stroke="var(--surface)"
          strokeWidth={2}
          opacity={active === null || active === i ? 1 : 0.55}
          onPointerEnter={() => setActive(i)}
          onPointerDown={() => setActive(i)}
        />
      ))}
      {hit && (
        <>
          <text x={C} y={C - 4} textAnchor="middle" fontSize={18} fontWeight={700} fill="var(--foreground)">
            {hit.percent.toFixed(2)}%
          </text>
          <text x={C} y={C + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">
            {hit.category.length > 18 ? `${hit.category.slice(0, 17)}…` : hit.category}
          </text>
        </>
      )}
    </svg>
  );
}

export function ShareholdingSection({ table }: { table: DataTable }) {
  const periods = table.columns.slice(1);
  const [col, setCol] = useState(0);

  // Newest period first in the tabs if columns are oldest → newest (e.g. FY21..FY26).
  const order = periods.map((p, i) => ({ p, i: i + 1 }));
  const looksAscending = periods.length > 1 && periods[0] < periods[periods.length - 1];
  if (looksAscending) order.reverse();
  const active = order[Math.min(col, order.length - 1)];

  const rawItems = table.rows
    .map((r) => ({ category: r[0], percent: num(r[active.i]) }))
    .filter((r): r is { category: string; percent: number } => !!r.category && r.percent !== null && r.percent > 0);
  const items =
    rawItems.length > COLORS.length
      ? [
          ...rawItems.slice(0, COLORS.length - 1),
          { category: "Other", percent: rawItems.slice(COLORS.length - 1).reduce((s, r) => s + r.percent, 0) },
        ]
      : rawItems;
  const total = items.reduce((s, r) => s + r.percent, 0);

  return (
    <div>
      {order.length > 1 && (
        <div role="tablist" aria-label="Period" className="mb-5 flex flex-wrap justify-end gap-2">
          {order.map((o, idx) => (
            <button
              key={o.p}
              role="tab"
              aria-selected={idx === col}
              onClick={() => setCol(idx)}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${idx === col ? "border-brand-dark bg-brand-dark text-white" : "border-border bg-surface text-muted hover:text-foreground"}`}
            >
              {o.p}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-muted">No shareholding data for {active.p}.</p>
      ) : (
        <div className="grid items-center gap-6 md:grid-cols-[1fr_220px]">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Equity shareholding · {active.p}</h3>
            <ul>
              {items.map((it, i) => (
                <li key={it.category} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,2fr)_auto] items-center gap-3 border-b border-border py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[i] }} aria-hidden />
                    {it.category}
                  </span>
                  <span className="h-2 rounded-full bg-background">
                    <span className="block h-2 rounded-full" style={{ width: `${Math.min(100, it.percent)}%`, background: COLORS[i] }} />
                  </span>
                  <span className="w-16 text-right font-semibold tabular-nums">{it.percent.toFixed(2)}%</span>
                </li>
              ))}
              <li className="flex justify-between pt-2.5 text-sm text-muted">
                <span>Total</span>
                <span className="font-semibold tabular-nums text-foreground">{total.toFixed(2)}%</span>
              </li>
            </ul>
          </div>
          <Donut items={items} />
        </div>
      )}
    </div>
  );
}
