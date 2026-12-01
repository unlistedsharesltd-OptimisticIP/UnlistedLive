import Papa from "papaparse";

/** A small spreadsheet: columns[0] is the row-label header. Values stay as entered. */
export type DataTable = { columns: string[]; rows: string[][] };

/** Parses text pasted from Excel/Sheets (tab-separated) or CSV. First row = headers. */
export function parseTable(text: string): DataTable | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  // Spreadsheet pastes are tab-separated; numbers like "1,240" contain commas,
  // so only fall back to comma-separated when there are no tabs at all.
  const delimiter = trimmed.includes("\t") ? "\t" : ",";
  const res = Papa.parse<string[]>(trimmed, { delimiter, skipEmptyLines: "greedy" });
  const [header, ...body] = res.data.map((r) => r.map((c) => String(c ?? "").trim()));
  if (!header || header.length < 2 || body.length === 0) {
    throw new Error("needs a header row and at least one data row, with 2+ columns");
  }
  const width = header.length;
  return {
    columns: header,
    rows: body.filter((r) => r.some(Boolean)).map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")),
  };
}

/** Back to tab-separated text for editing in the CMS. */
export function tableToText(t: DataTable | null | undefined): string {
  if (!t) return "";
  return [t.columns, ...t.rows].map((r) => r.join("\t")).join("\n");
}

/** Reads "1,234.5", "-49", "(12)", "₹3.4", "48.9%" as numbers; "—", "-", "" as null. */
export function num(v: string | number | null | undefined): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (!v) return null;
  let s = v.trim().replace(/[₹,%\s]/g, "");
  if (/^\(.*\)$/.test(s)) s = `-${s.slice(1, -1)}`;
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Change from previous to latest value, relative to the previous value's magnitude. */
export function pctChange(prev: number | null, latest: number | null): number | null {
  if (prev === null || latest === null || prev === 0) return null;
  return ((latest - prev) / Math.abs(prev)) * 100;
}

const COPIED_BADGE = /\s*[▲▼]\s*[\d.,]*%?\s*$/;

/** Tidies a pasted table for display: strips copied "▼21%" change badges and drops empty columns. */
export function cleanTable(t: DataTable): DataTable {
  const rows = t.rows.map((r) => r.map((c) => (c ?? "").replace(COPIED_BADGE, "")));
  const keep = t.columns.map((c, i) => i === 0 || !!c.trim() || rows.some((r) => (r[i] ?? "").trim() !== ""));
  return { columns: t.columns.filter((_, i) => keep[i]), rows: rows.map((r) => r.filter((_, i) => keep[i])) };
}
