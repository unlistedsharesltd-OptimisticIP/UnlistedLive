import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";
import { getShareBySlug } from "@/lib/data";
import { drhpLabel, priceLabel } from "@/lib/format";
import { slugFromParam } from "@/lib/urls";

export const alt = "Unlisted share price card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Social preview card for each share page (WhatsApp, LinkedIn, X, etc.).
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const slug = slugFromParam((await params).slug);
  const share = slug ? await getShareBySlug(slug) : null;
  const name = share?.name ?? siteConfig.name;
  const logo = share?.logo_url ? await logoDataUrl(share.logo_url) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #0b3d91 0%, #072a66 70%, #0c7f63 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 700 }}>
          <div style={{ display: "flex", background: "white", color: "#0b3d91", borderRadius: 12, padding: "6px 12px" }}>VS</div>
          {siteConfig.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 28, opacity: 0.8 }}>Unlisted share price</div>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser
              <img src={logo} width={120} height={120} alt="" style={{ borderRadius: 20, background: "white", objectFit: "contain" }} />
            )}
            <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1 }}>{name}</div>
          </div>
          {share && (
            <div style={{ display: "flex", gap: 32, marginTop: 24, fontSize: 34 }}>
              <span style={{ fontWeight: 800 }}>{priceLabel(share.indicative_price)}</span>
              <span style={{ opacity: 0.85 }}>{share.sector}</span>
              <span style={{ opacity: 0.85 }}>{drhpLabel(share.drhp_status)}</span>
            </div>
          )}
        </div>
        <div style={{ fontSize: 22, opacity: 0.75 }}>Indicative price only · not an offer · not a stock exchange</div>
      </div>
    ),
    size,
  );
}

/** The logo as a data URL, or null if it can't be fetched or isn't PNG/JPEG (a bad logo must not break the card). */
async function logoDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(3000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(png|jpe?g)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}
