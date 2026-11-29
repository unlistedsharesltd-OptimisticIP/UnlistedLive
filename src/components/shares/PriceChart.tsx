"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="max-w-[13rem] whitespace-normal rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="text-muted">{formatDate(p.recorded_at)}</p>
      <p className="text-sm font-semibold">{formatINR(p.price)}</p>
      {p.event && <p className="mt-1 border-t border-border pt-1 font-medium text-accent-dark">● {p.event}</p>}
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
      <div className="h-64 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={shown} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={shortDate}
              tick={{ fontSize: 12, fill: "var(--muted)" }}
              axisLine={false}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={["auto", "auto"]}
              tickFormatter={(v: number) => `₹${v.toLocaleString("en-IN")}`}
              tick={{ fontSize: 12, fill: "var(--muted)" }}
              axisLine={false}
              tickLine={false}
              width={72}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
            <Line
              type="monotone"
              dataKey="price"
              stroke="var(--brand)"
              strokeWidth={2}
              isAnimationActive={false}
              dot={(props: { cx?: number; cy?: number; index?: number; payload?: Point }) =>
                props.payload?.event ? (
                  <circle
                    key={`ev-${props.index}`}
                    cx={props.cx}
                    cy={props.cy}
                    r={6}
                    fill="var(--accent)"
                    stroke="var(--surface)"
                    strokeWidth={2}
                  />
                ) : (
                  <g key={`d-${props.index}`} />
                )
              }
              activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {eventCount > 0 && (
        <p className="mt-2 text-xs text-muted">
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-hidden />
          Key events — hover a circle for details.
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
