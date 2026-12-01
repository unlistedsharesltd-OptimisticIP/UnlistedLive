"use client";

import { useEffect, useRef, useState } from "react";

/** Size of an element, kept in sync as it resizes (0 × 0 until mounted). */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** About `count` round tick values that cover [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = Math.floor(min / step) * step; ; v += step) {
    ticks.push(Number(v.toFixed(10)));
    if (v >= max - step * 1e-9) break;
  }
  return ticks;
}

/** Smooth line through the points that never overshoots them (monotone cubic). */
export function monotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  const r = (v: number) => Math.round(v * 10) / 10;
  if (n === 0) return "";
  let d = `M${r(pts[0].x)},${r(pts[0].y)}`;
  if (n === 1) return d;
  const dx: number[] = [];
  const s: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    s[i] = dx[i] ? (pts[i + 1].y - pts[i].y) / dx[i] : 0;
  }
  const m = [s[0]];
  for (let i = 1; i < n - 1; i++) {
    m[i] = s[i - 1] * s[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / s[i - 1] + (dx[i] + 2 * dx[i - 1]) / s[i]);
  }
  m[n - 1] = s[n - 2];
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r(pts[i].x + h)},${r(pts[i].y + m[i] * h)} ${r(pts[i + 1].x - h)},${r(pts[i + 1].y - m[i + 1] * h)} ${r(pts[i + 1].x)},${r(pts[i + 1].y)}`;
  }
  return d;
}

/** Shared look for hover tooltips. */
export const tooltipClass =
  "pointer-events-none absolute z-10 max-w-[13rem] whitespace-normal rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg";
