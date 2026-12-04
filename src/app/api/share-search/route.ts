import { getShares } from "@/lib/data";

/** Slim list of enabled shares for the header search box. Cached with the "shares" tag, so admin edits refresh it. */
export async function GET() {
  const shares = await getShares();
  return Response.json(
    shares.map((s) => ({ name: s.name, slug: s.slug, sector: s.sector, isin: s.isin, price: s.indicative_price, logo_url: s.logo_url })),
  );
}
