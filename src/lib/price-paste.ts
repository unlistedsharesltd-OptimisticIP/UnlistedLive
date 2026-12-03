import { num } from "./table";

type Matchable = { id: string; name: string; slug: string; isin: string | null };

/** A pasted row that carries its own date (spreadsheet columns: share, price, date). */
export type DatedEntry = { id: string; name: string; price: number; date: string };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Reads a spreadsheet date as YYYY-MM-DD. Accepts 2026-11-15, 15/11/2026, 15-11-26, 15.11.2026
 * (day first, Indian style), 15 Nov 2026 and 15-Nov-26. Returns null if it is not a real date.
 */
export function parsePasteDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let r: RegExpMatchArray | null;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))) [d, m, y] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s,-]+(\d{2}|\d{4})$/))) {
    d = +r[1];
    m = MONTHS.indexOf(r[2].slice(0, 3).toLowerCase()) + 1;
    y = +r[3];
  } else return null;
  if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (m < 1 || t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}

/**
 * Matches pasted lines to shares by slug, ISIN or name (case-insensitive).
 * Lines without a date fill `values` (one new price per share). Tab-separated lines with a third
 * column are dated entries: `dated` keeps every one, so one share can get prices for many days.
 */
export function parsePaste(text: string, rows: Matchable[], today: string) {
  const byKey = new Map<string, Matchable>();
  for (const r of rows) {
    byKey.set(r.slug.toLowerCase(), r);
    byKey.set(r.name.toLowerCase(), r);
    if (r.isin) byKey.set(r.isin.toLowerCase(), r);
  }
  const values: Record<string, string> = {};
  const dated = new Map<string, DatedEntry>(); // key: share id + date, so a repeated row replaces the earlier one
  const unmatched: string[] = [];
  const badDates: string[] = [];
  let first = true;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const isFirst = first;
    first = false;
    // Spreadsheet rows are tab-separated; otherwise "Name, 1,520" → name + last field.
    const cols = line.includes("\t")
      ? line.split("\t").map((s) => s.trim())
      : line.match(/^(.+?)\s*[,;:]\s*([₹\d.,\s]+)$/)?.slice(1);
    const row = cols?.[0] ? byKey.get(cols[0].toLowerCase()) : undefined;
    const dateText = cols && cols.length >= 3 ? cols[2] : "";
    const price = num((dateText ? cols?.[1] : cols?.[cols.length - 1]) ?? "");
    if (!row || price === null || price <= 0) {
      // A copied header row ("Share  Price  Date") has no number in the price column: skip it quietly.
      if (!(isFirst && !row && price === null)) unmatched.push(line);
      continue;
    }
    if (!dateText) {
      values[row.id] = String(price);
      continue;
    }
    const date = parsePasteDate(dateText);
    if (!date || date > today) {
      badDates.push(line);
      continue;
    }
    dated.set(`${row.id}|${date}`, { id: row.id, name: row.name, price, date });
  }
  const entries = [...dated.values()].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  return { values, dated: entries, unmatched, badDates };
}
