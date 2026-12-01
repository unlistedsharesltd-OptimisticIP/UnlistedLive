"use client";

import { useState } from "react";
import { cleanTable, num, pctChange } from "@/lib/table";
import type { Statements, StatementKind } from "@/lib/types";
import { niceTicks, tooltipClass, useSize } from "./chart-utils";

const KINDS: { key: StatementKind; label: string }[] = [
  { key: "income", label: "Income statement" },
  { key: "balance", label: "Balance sheet" },
  { key: "cashflow", label: "Cash flow" },
];

const REVENUE = /^(total\s+)?(revenue|net sales|sales|income from operations|total income)/i;
const PAT = /^(pat\b|net profit|profit after tax|net income)/i;
const RED = "#dc2626";

type Series = { name: string; color: string; values: (number | null)[] };

/**
 * Accounting style: negatives in brackets. Coloured by `change` when given
 * (green = up vs previous period, red = down), otherwise negatives are red.
 */
function Amount({ v, change }: { v: string; change?: number | null }) {
  const n = num(v);
  if (!v) return <>—</>;
  const text = n !== null && n < 0 ? `(${v.replace(/^\s*-/, "")})` : v;
  const tone =
    change !== undefined && change !== null && Number.isFinite(change)
      ? change >= 0
        ? "text-accent-dark"
        : "text-red-600"
      : n !== null && n < 0
        ? "text-red-600"
        : "";
  return <span className={tone}>{text}</span>;
}

function Change({ value }: { value: number | null }) {
  if (value === null || !Number.isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span className={`block text-[11px] font-medium ${up ? "text-accent-dark" : "text-red-600"}`} title="Change vs previous period">
      {up ? "+" : "−"}
      {Math.abs(value) >= 1000 ? ">999" : Math.abs(value).toFixed(0)}% vs prev
    </span>
  );
}

const M = { top: 10, right: 8, bottom: 24, left: 52 }; // plot margins

/** Grouped bar chart drawn as plain SVG; negative values are red and hang below zero. */
function Bars({ periods, series }: { periods: string[]; series: Series[] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const w = Math.max(0, width - M.left - M.right);
  const h = Math.max(0, height - M.top - M.bottom);
  const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all), 5);
  const lo = ticks[0];
  const range = ticks[ticks.length - 1] - lo || 1;
  const y = (v: number) => M.top + h - ((v - lo) / range) * h;
  const band = w / periods.length;
  const gap = 4;
  const n = series.length;
  const barW = Math.max(2, Math.min(n === 1 ? 44 : 32, (band * 0.8 - gap * (n - 1)) / n));
  const groupW = barW * n + gap * (n - 1);

  const bar = (x0: number, v: number) => {
    const top = Math.min(y(v), y(0));
    const bh = Math.abs(y(v) - y(0));
    const r = Math.min(4, barW / 2, bh);
    // Round the end away from zero.
    return v >= 0
      ? `M${x0},${top + bh}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${top + bh}Z`
      : `M${x0},${top}V${top + bh - r}Q${x0},${top + bh} ${x0 + r},${top + bh}H${x0 + barW - r}Q${x0 + barW},${top + bh} ${x0 + barW},${top + bh - r}V${top}Z`;
  };
  const ax = active !== null ? M.left + active * band + band / 2 : 0;

  return (
    <div ref={ref} className="relative h-52 w-full">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="block touch-pan-y select-none"
          onPointerLeave={() => setActive(null)}
          role="img"
          aria-label={`${series.map((s) => s.name).join(" and ")} chart`}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray={v === 0 ? undefined : "2 4"} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)">
                {v.toLocaleString("en-IN")}
              </text>
            </g>
          ))}
          {periods.map((p, i) => {
            const x0 = M.left + i * band + (band - groupW) / 2;
            return (
              <g key={p + i} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
                <rect x={M.left + i * band} y={M.top} width={band} height={h} rx={6} fill={active === i ? "var(--brand-light)" : "transparent"} />
                {series.map((s, si) => {
                  const v = s.values[i];
                  return v === null ? null : <path key={s.name} d={bar(x0 + si * (barW + gap), v)} fill={v < 0 ? RED : s.color} />;
                })}
                <text x={M.left + i * band + band / 2} y={M.top + h + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">
                  {p}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {active !== null && (
        <div
          className={tooltipClass}
          style={{ top: M.top, left: ax, transform: ax > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
        >
          <p className="text-muted">{periods[active]}</p>
          {series.map((s) => (
            <p key={s.name} className="flex justify-between gap-4">
              <span>{s.name}</span>
              <span className="font-semibold tabular-nums">{s.values[active]?.toLocaleString("en-IN") ?? "—"}</span>
            </p>
          ))}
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
  // Row charted instead of the default Revenue & PAT view.
  const [picked, setPicked] = useState<number | null>(null);

  if (!period || kinds.length === 0) return null;
  const activeKind = kinds.find((k) => k.key === kind) ? kind : kinds[0].key;
  const table = cleanTable(statements[period]![activeKind]!);
  const valueCols = table.columns.slice(1);
  const last = valueCols.length; // index into row (row[0] is the label)

  // Chart: the picked row, otherwise Revenue and PAT from the income statement.
  let chartPeriods = valueCols;
  let series: Series[] = [];
  const pickedRow = picked !== null ? table.rows[picked] : undefined;
  if (pickedRow) {
    series = [{ name: pickedRow[0], color: "var(--brand)", values: pickedRow.slice(1).map((v) => num(v)) }];
  } else if (statements[period]?.income) {
    const income = cleanTable(statements[period]!.income!);
    chartPeriods = income.columns.slice(1);
    const rev = income.rows.find((r) => REVENUE.test(r[0].trim()));
    const pat = income.rows.find((r) => PAT.test(r[0].trim()));
    if (rev) series.push({ name: "Revenue", color: "var(--brand)", values: rev.slice(1).map((v) => num(v)) });
    if (pat) series.push({ name: "PAT", color: "var(--accent)", values: pat.slice(1).map((v) => num(v)) });
  }
  // Leave out periods with no values at all.
  const shown = chartPeriods.map((_, i) => i).filter((i) => series.some((s) => s.values[i] !== null && s.values[i] !== undefined));
  const chart = {
    periods: shown.map((i) => chartPeriods[i]),
    series: series.map((s) => ({ ...s, values: shown.map((i) => s.values[i] ?? null) })),
  };
  const hasLoss = chart.series.some((s) => s.values.some((v) => v !== null && v < 0));
  const seriesColor = (label: string) =>
    !pickedRow && activeKind === "income" ? (REVENUE.test(label.trim()) ? "var(--brand)" : PAT.test(label.trim()) ? "var(--accent)" : null) : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border">
        <div role="tablist" aria-label="Statement" className="-mb-px flex gap-5 overflow-x-auto [scrollbar-width:none]">
          {kinds.map((k) => (
            <button
              key={k.key}
              role="tab"
              aria-selected={activeKind === k.key}
              onClick={() => {
                setKind(k.key);
                setPicked(null);
              }}
              className={`whitespace-nowrap border-b-2 pb-2.5 text-sm font-semibold ${activeKind === k.key ? "border-brand text-brand" : "border-transparent text-muted hover:text-foreground"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
        {periods.length > 1 && (
          <div role="tablist" aria-label="Period" className="mb-2 flex gap-1 text-xs font-semibold">
            {periods.map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={period === p}
                onClick={() => {
                  setPeriod(p);
                  setPicked(null);
                }}
                className={`rounded-md px-2.5 py-1 capitalize ${period === p ? "bg-brand text-white" : "text-muted hover:bg-background"}`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">₹ Cr unless stated · losses in (brackets) · tap a row to chart it</p>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th className="sticky left-0 z-10 bg-surface py-2 pr-4 text-left font-medium">{table.columns[0] || "Particulars"}</th>
              {valueCols.map((c, i) => (
                <th
                  key={c + i}
                  className={`whitespace-nowrap px-3 py-2 text-right font-medium ${i === last - 1 ? "border-l-2 border-brand font-semibold text-brand" : ""}`}
                >
                  {c}
                  {i === last - 1 && <span className="ml-1.5 rounded bg-brand-light px-1 py-0.5 text-[10px] uppercase tracking-wide">Latest</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, ri) => {
              const dot = seriesColor(r[0]);
              return (
                <tr
                  key={r[0] + ri}
                  onClick={() => setPicked(picked === ri ? null : ri)}
                  aria-selected={picked === ri}
                  className={`cursor-pointer border-t border-dashed border-border ${picked === ri ? "bg-brand-light" : "bg-surface hover:bg-background"}`}
                >
                  <td className="sticky left-0 z-10 bg-inherit py-2.5 pr-4">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: dot ?? "transparent" }} aria-hidden />
                      {r[0]}
                    </span>
                  </td>
                  {r.slice(1).map((v, ci) => {
                    const isLatest = ci === last - 1;
                    const change = isLatest && last > 1 ? pctChange(num(r[last - 1]), num(r[last])) : undefined;
                    return (
                      <td
                        key={ci}
                        className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${isLatest ? "border-l-2 border-brand font-semibold" : ""}`}
                      >
                        <Amount v={v} change={change} />
                        {change !== undefined && <Change value={change} />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {chart.periods.length > 1 && chart.series.length > 0 && (
        <div className="mt-6 rounded-2xl bg-background p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{pickedRow ? pickedRow[0] : "Revenue & PAT trend"}</p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              {chart.series.map((s) => (
                <span key={s.name} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
                  {s.name}
                </span>
              ))}
              {hasLoss && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: RED }} aria-hidden />
                  Negative
                </span>
              )}
              {pickedRow && (
                <button type="button" onClick={() => setPicked(null)} className="font-semibold text-brand">
                  ← Revenue & PAT
                </button>
              )}
            </div>
          </div>
          <Bars periods={chart.periods} series={chart.series} />
        </div>
      )}
    </div>
  );
}
