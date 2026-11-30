import { num } from "./table";

type Matchable = { id: string; name: string; slug: string; isin: string | null };

/** Matches a pasted line to a share by slug, ISIN or name (case-insensitive). */
export function parsePaste(text: string, rows: Matchable[]) {
  const byKey = new Map<string, Matchable>();
  for (const r of rows) {
    byKey.set(r.slug.toLowerCase(), r);
    byKey.set(r.name.toLowerCase(), r);
    if (r.isin) byKey.set(r.isin.toLowerCase(), r);
  }
  const values: Record<string, string> = {};
  const unmatched: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    // Spreadsheet rows are tab-separated; otherwise "Name, 1,520" → name + last field.
    const m = line.includes("\t") ? line.split("\t").map((s) => s.trim()) : line.match(/^(.+?)\s*[,;:]\s*([₹\d.,\s]+)$/)?.slice(1);
    const key = m?.[0]?.toLowerCase();
    const price = num(m?.[m.length - 1] ?? "");
    const row = key ? byKey.get(key) : undefined;
    if (row && price !== null && price > 0) values[row.id] = String(price);
    else unmatched.push(line);
  }
  return { values, unmatched };
}
