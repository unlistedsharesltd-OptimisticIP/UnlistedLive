import Link from "@/components/Link";
import type { Share } from "@/lib/types";
import { sectorUrl } from "@/lib/urls";

const MAX_TILES = 7; // plus the "All shares" tile

/** Home hero: number of listed shares per sector as raised 3D tiles linking to the filtered list. */
export function SectorKeys({ shares }: { shares: Share[] }) {
  const counts = new Map<string, number>();
  for (const s of shares) {
    const sector = s.sector.trim();
    if (sector) counts.set(sector, (counts.get(sector) ?? 0) + 1);
  }
  const sectors = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const shown = sectors.slice(0, MAX_TILES);

  return (
    <div className="mx-auto w-full max-w-[540px] [perspective:1400px]">
      <div className="transition-transform duration-500 lg:[transform:rotateY(-10deg)_rotateX(6deg)] lg:hover:[transform:rotateY(0deg)_rotateX(0deg)]">
        <p className="eyebrow">Sector insights</p>
        <p className="mt-1 text-lg font-bold">
          {shares.length} shares across {sectors.length} sector{sectors.length === 1 ? "" : "s"}
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
          {shown.map(([sector, n]) => (
            <li key={sector}>
              <Link href={sectorUrl(sector)} className="key3d flex h-full flex-col px-4 pb-4 pt-3">
                <span className="text-3xl font-extrabold leading-none text-brand tabular-nums">{n}</span>
                <span className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{sector}</span>
                <span className="mt-auto pt-1 text-xs text-muted">
                  {n === 1 ? "share" : "shares"} <span aria-hidden>→</span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/shares"
              className="key3d flex h-full flex-col !border-brand-dark !bg-gradient-to-b from-brand to-brand-dark px-4 pb-4 pt-3 text-white"
            >
              <span className="text-3xl font-extrabold leading-none tabular-nums">{shares.length}</span>
              <span className="mt-2 text-sm font-semibold">All shares</span>
              <span className="mt-auto pt-1 text-xs text-white/80">
                Browse all <span aria-hidden>→</span>
              </span>
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
