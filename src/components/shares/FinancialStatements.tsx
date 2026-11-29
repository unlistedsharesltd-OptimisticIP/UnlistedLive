"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { num, pctChange } from "@/lib/table";
import type { Statements, StatementKind } from "@/lib/types";

const KINDS: { key: StatementKind; label: string }[] = [
  { key: "income", label: "Income" },
  { key: "balance", label: "Balance sheet" },
  { key: "cashflow", label: "Cash flow" },
];

function Badge({ change }: { change: number | null }) {
  if (change === null || !Number.isFinite(change)) return null;
  const up = change >= 0;
  return (
    <span
      className={`ml-2 inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${up ? "bg-accent/10 text-accent-dark" : "bg-red-50 text-red-600"}`}
      title="Change vs previous period"
    >
      {up ? "▲" : "▼"}
      {Math.abs(change) >= 1000 ? ">999" : Math.abs(change).toFixed(0)}%
    </span>
  );
}

export function FinancialStatements({ statements }: { statements: Statements }) {
  const periods = (["annual", "quarterly"] as const).filter((p) => statements[p] && Object.keys(statements[p]!).length);
  const [period, setPeriod] = useState(periods[0]);
  const kinds = KINDS.filter((k) => period && statements[period]?.[k.key]);
  const [kind, setKind] = useState<StatementKind>(kinds[0]?.key ?? "income");
  const [rowIdx, setRowIdx] = useState(0);

  if (!period || kinds.length === 0) return null;
  const activeKind = kinds.find((k) => k.key === kind) ? kind : kinds[0].key;
  const table = statements[period]![activeKind]!;
  const valueCols = table.columns.slice(1);
  const last = valueCols.length; // index into row (row[0] is the label)
  const selected = table.rows[Math.min(rowIdx, table.rows.length - 1)];
  const chartData = selected
    ? valueCols.map((c, i) => ({ period: c, value: num(selected[i + 1]) })).filter((d) => d.value !== null)
    : [];

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        {periods.length > 1 && (
          <div role="tablist" aria-label="Period" className="flex rounded-full border border-border bg-background p-1">
            {periods.map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={period === p}
                onClick={() => {
                  setPeriod(p);
                  setRowIdx(0);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize ${period === p ? "bg-surface text-accent-dark shadow-sm" : "text-muted"}`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
        <div role="tablist" aria-label="Statement" className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <button
              key={k.key}
              role="tab"
              aria-selected={activeKind === k.key}
              onClick={() => {
                setKind(k.key);
                setRowIdx(0);
              }}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${activeKind === k.key ? "border-brand-dark bg-brand-dark text-white" : "border-border bg-surface text-muted hover:text-foreground"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-background text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="sticky left-0 z-10 bg-background px-4 py-3 text-left font-medium">{table.columns[0] || "Particulars"}</th>
              {valueCols.map((c, i) => (
                <th
                  key={c + i}
                  className={`px-4 py-3 text-right font-medium ${i === last - 1 ? "bg-accent/10 text-accent-dark" : ""}`}
                >
                  {c}
                  {i === last - 1 && <span className="block text-[10px] font-semibold">Latest</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, ri) => {
              const prev = num(r[last - 1]);
              const latest = num(r[last]);
              return (
                <tr
                  key={r[0] + ri}
                  onClick={() => setRowIdx(ri)}
                  className={`cursor-pointer border-t border-border hover:bg-brand-light/40 ${ri === rowIdx ? "bg-brand-light/50" : ""}`}
                  aria-selected={ri === rowIdx}
                >
                  <td className="sticky left-0 z-10 bg-surface px-4 py-3 font-medium">{r[0]}</td>
                  {r.slice(1).map((v, ci) => {
                    const n = num(v);
                    return (
                      <td
                        key={ci}
                        className={`whitespace-nowrap px-4 py-3 text-right tabular-nums ${n !== null && n < 0 ? "text-red-600" : ""} ${ci === last - 1 ? "bg-accent/5" : ""}`}
                      >
                        {v || "—"}
                        {ci === last - 1 && last > 1 && <Badge change={pctChange(prev, latest)} />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && chartData.length > 1 && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold">
            {selected[0]} <span className="font-normal text-muted">— click any row to chart it</span>
          </p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "var(--brand-light)" }}
                  formatter={(v) => [Number(v).toLocaleString("en-IN"), selected[0]]}
                  contentStyle={{ borderRadius: 8, borderColor: "var(--border)", fontSize: 13 }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {chartData.map((d) => (
                    <Cell key={d.period} fill={(d.value ?? 0) < 0 ? "#dc2626" : "var(--brand)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
