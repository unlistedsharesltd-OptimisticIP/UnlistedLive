"use client";

import { useState } from "react";
import { niceTicks, tooltipClass, useSize } from "./chart-utils";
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

const M = { top: 10, right: 8, bottom: 24, left: 52 }; // plot margins

/** Bar chart drawn as plain SVG; negative values are red and hang below zero. */
function Bars({ data, name }: { data: { period: string; value: number }[]; name: string }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const w = Math.max(0, width - M.left - M.right);
  const h = Math.max(0, height - M.top - M.bottom);
  const values = data.map((d) => d.value);
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values), 5);
  const lo = ticks[0];
  const range = ticks[ticks.length - 1] - lo || 1;
  const y = (v: number) => M.top + h - ((v - lo) / range) * h;
  const band = w / data.length;
  const barW = Math.min(44, band * 0.8);

  const bar = (i: number, v: number) => {
    const x0 = M.left + i * band + (band - barW) / 2;
    const top = Math.min(y(v), y(0));
    const bh = Math.abs(y(v) - y(0));
    const r = Math.min(4, barW / 2, bh);
    // Round the end away from zero.
    return v >= 0
      ? `M${x0},${top + bh}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${top + bh}Z`
      : `M${x0},${top}V${top + bh - r}Q${x0},${top + bh} ${x0 + r},${top + bh}H${x0 + barW - r}Q${x0 + barW},${top + bh} ${x0 + barW},${top + bh - r}V${top}Z`;
  };
  const a = active !== null ? data[active] : null;
  const ax = active !== null ? M.left + active * band + band / 2 : 0;

  return (
    <div ref={ref} className="relative h-48 w-full">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="block touch-pan-y select-none"
          onPointerLeave={() => setActive(null)}
          role="img"
          aria-label={`${name} chart`}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={y(v)} y2={y(v)} stroke="var(--border)" />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)">
                {v.toLocaleString("en-IN")}
              </text>
            </g>
          ))}
          {data.map((d, i) => (
            <g key={d.period + i} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              <rect x={M.left + i * band} y={M.top} width={band} height={h} fill={active === i ? "var(--brand-light)" : "transparent"} />
              <path d={bar(i, d.value)} fill={d.value < 0 ? "#dc2626" : "var(--brand)"} />
              <text x={M.left + i * band + band / 2} y={M.top + h + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">
                {d.period}
              </text>
            </g>
          ))}
        </svg>
      )}
      {a && (
        <div
          className={tooltipClass}
          style={{ top: M.top, left: ax, transform: ax > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
        >
          <p className="text-muted">{a.period}</p>
          <p className="text-sm font-semibold">{a.value.toLocaleString("en-IN")}</p>
          <p className="text-muted">{name}</p>
        </div>
      )}
    </div>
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
    ? valueCols
        .map((c, i) => ({ period: c, value: num(selected[i + 1]) }))
        .filter((d): d is { period: string; value: number } => d.value !== null)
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
          <Bars data={chartData} name={selected[0]} />
        </div>
      )}
    </div>
  );
}
