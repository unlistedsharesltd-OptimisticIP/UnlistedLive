"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { num, type DataTable } from "@/lib/table";

// Fixed order, never cycled: categories beyond six are folded into "Other".
const COLORS = ["#0b3d91", "#10a37f", "#d97706", "#7c3aed", "#0284c7", "#64748b"];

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
          <div className="mx-auto h-52 w-52" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="percent"
                  nameKey="category"
                  innerRadius="58%"
                  outerRadius="95%"
                  paddingAngle={1}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {items.map((it, i) => (
                    <Cell key={it.category} fill={COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, n) => [`${Number(v).toFixed(2)}%`, String(n)]}
                  contentStyle={{ borderRadius: 8, borderColor: "var(--border)", fontSize: 13 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
