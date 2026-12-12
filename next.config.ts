import type { NextConfig } from "next";

/** Renamed / removed shares (public.share_redirects), as real 301s. Read at build time, so each
 * deploy picks up new ones; until then the share page itself redirects. */
async function shareRedirects() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const res = await fetch(`${url}/rest/v1/share_redirects?select=old_slug,new_slug`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return []; // table not created yet
    const rows: { old_slug: string; new_slug: string | null }[] = await res.json();
    return rows.map((r) => ({
      source: `/shares/${r.old_slug}-unlisted-share-price`,
      destination: r.new_slug ? `/shares/${r.new_slug}-unlisted-share-price` : "/shares",
      statusCode: 301 as const,
    }));
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      // The production vercel.app address duplicates the real domain; send visitors and crawlers there.
      {
        source: "/:path*",
        has: [{ type: "host", value: "unlisted-live-six.vercel.app" }],
        destination: "https://www.varadshares.com/:path*",
        statusCode: 301,
      },
      // Old share URLs (/shares/{slug}) → keyword URLs (/shares/{slug}-unlisted-share-price). See src/lib/urls.ts.
      {
        source: "/shares/:slug((?!.*-unlisted-share-price$)[^/]+)",
        destination: "/shares/:slug-unlisted-share-price",
        statusCode: 301,
      },
      ...(await shareRedirects()),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
