"use client";

import { useMemo, useState } from "react";
import { monotonePath, niceTicks, tooltipClass, useSize } from "./chart-utils";
import { formatDate, formatINR } from "@/lib/format";
import type { Pair, PricePoint } from "@/lib/types";

const DAY = 86_400_000;
const RANGES = [
  { key: "1W", days: 7 },
  { key: "1M", days: 30 },
  { key: "6M", days: 182 },
  { key: "1Y", days: 365 },
  { key: "3Y", days: 1095 },
  { key: "5Y", days: 1826 },
  { key: "All", days: Infinity },
] as const;

type Point = PricePoint & { t: number; event?: string };

const shortDate = (t: number) => new Date(t).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

/** Marks the price point nearest each event date (within 20 days) so it can show a circle. */
function withEvents(history: PricePoint[], events: Pair[]): Point[] {
  const pts: Point[] = history.map((p) => ({ ...p, t: new Date(p.recorded_at).getTime() }));
  for (const e of events) {
    const t = new Date(e.label).getTime();
    if (!Number.isFinite(t) || pts.length === 0) continue;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].t - t) < Math.abs(pts[best].t - t)) best = i;
    if (Math.abs(pts[best].t - t) <= 20 * DAY) pts[best].event = pts[best].event ? `${pts[best].event} · ${e.value}` : e.value;
  }
  return pts;
}

const M = { top: 10, right: 10, bottom: 26, left: 72 }; // plot margins

function TooltipBody({ p }: { p: Point }) {
  return (
    <>
      <p className="text-muted">{formatDate(p.recorded_at)}</p>
      <p className="text-sm font-semibold">{formatINR(p.price)}</p>
      {p.event && <p className="mt-1 border-t border-border pt-1 font-medium text-accent-dark">● {p.event}</p>}
    </>
  );
}

/** Line chart drawn as plain SVG, with a hover/tap tooltip. */
function Chart({ points }: { points: Point[] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const w = Math.max(0, width - M.left - M.right);
  const h = Math.max(0, height - M.top - M.bottom);
  const t0 = points[0].t;
  const span = points[points.length - 1].t - t0 || 1;
  const prices = points.map((p) => p.price);
  const yTicks = niceTicks(Math.min(...prices), Math.max(...prices), 5);
  const y0 = yTicks[0];
  const ySpan = yTicks[yTicks.length - 1] - y0 || 1;
  const x = (t: number) => M.left + ((t - t0) / span) * w;
  const y = (v: number) => M.top + h - ((v - y0) / ySpan) * h;
  const xy = points.map((p) => ({ x: x(p.t), y: y(p.price) }));

  // Evenly spaced date labels, skipping repeats (e.g. two in the same month).
  const xCount = Math.max(2, Math.floor(w / 70));
  const xTicks: { t: number; label: string }[] = [];
  for (let i = 0; i < xCount; i++) {
    const t = t0 + (span * i) / (xCount - 1);
    const label = shortDate(t);
    if (!xTicks.some((k) => k.label === label)) xTicks.push({ t, label });
  }

  const pick = (clientX: number, el: SVGSVGElement) => {
    const px = clientX - el.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < xy.length; i++) if (Math.abs(xy[i].x - px) < Math.abs(xy[best].x - px)) best = i;
    setActive(best);
  };
  const a = active !== null ? points[active] : null;
  const ax = active !== null ? xy[active] : null;

  return (
    <div ref={ref} className="relative h-64 w-full sm:h-72">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="block touch-pan-y select-none"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setActive(null)}
          role="img"
          aria-label="Indicative price chart"
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={y(v)} y2={y(v)} stroke="var(--border)" />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--muted)">
                ₹{v.toLocaleString("en-IN")}
              </text>
            </g>
          ))}
          {xTicks.map((k, i) => (
            <text
              key={k.t}
              x={x(k.t)}
              y={M.top + h + 18}
              textAnchor={i === xTicks.length - 1 && xTicks.length > 1 ? "end" : "middle"}
              fontSize={12}
              fill="var(--muted)"
            >
              {k.label}
            </text>
          ))}
          {ax && <line x1={ax.x} x2={ax.x} y1={M.top} y2={M.top + h} stroke="var(--muted)" strokeDasharray="3 3" />}
          <path d={monotonePath(xy)} fill="none" stroke="var(--brand)" strokeWidth={2} />
          {points.map((p, i) =>
            p.event ? <circle key={i} cx={xy[i].x} cy={xy[i].y} r={6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} /> : null,
          )}
          {ax && <circle cx={ax.x} cy={ax.y} r={5} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />}
        </svg>
      )}
      {a && ax && (
        <div
          className={tooltipClass}
          style={{ top: M.top, left: ax.x, transform: ax.x > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
        >
          <TooltipBody p={a} />
        </div>
      )}
    </div>
  );
}

export function PriceChart({ data, events = [] }: { data: PricePoint[]; events?: Pair[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("1Y");
  const all = useMemo(() => withEvents(data, events), [data, events]);
  const shown = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)!.days;
    if (!Number.isFinite(days) || all.length === 0) return all;
    const from = all[all.length - 1].t - days * DAY;
    // Keep the last point before the window so the line starts at the window edge.
    const startIdx = Math.max(0, all.findIndex((p) => p.t >= from) - 1);
    return all.slice(startIdx);
  }, [all, range]);

  if (data.length < 2) {
    return <p className="py-10 text-center text-sm text-muted">Price history will appear after more price updates.</p>;
  }
  const change = shown.length > 1 ? ((shown[shown.length - 1].price - shown[0].price) / shown[0].price) * 100 : null;
  const eventCount = shown.filter((p) => p.event).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Chart range" className="flex flex-wrap gap-1 rounded-full bg-background p-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={range === r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${range === r.key ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {r.key}
            </button>
          ))}
        </div>
        {change !== null && (
          <span className={`text-sm font-semibold ${change >= 0 ? "text-accent-dark" : "text-red-600"}`}>
            {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% in {range === "All" ? "full history" : range}
          </span>
        )}
      </div>
      <Chart points={shown} />
      {eventCount > 0 && (
        <p className="mt-2 text-xs text-muted">
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-hidden />
          Key events — hover or tap the chart for details.
        </p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">View price history table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-muted">
              <th className="py-1 font-medium">Date</th>
              <th className="py-1 text-right font-medium">Indicative price</th>
            </tr>
          </thead>
          <tbody>
            {[...shown].reverse().map((p) => (
              <tr key={p.recorded_at} className="border-t border-border">
                <td className="py-1">
                  {formatDate(p.recorded_at)}
                  {p.event && <span className="ml-2 text-xs text-accent-dark">● {p.event}</span>}
                </td>
                <td className="py-1 text-right">{formatINR(p.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
