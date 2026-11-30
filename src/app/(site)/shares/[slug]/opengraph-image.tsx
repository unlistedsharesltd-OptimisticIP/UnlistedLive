import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";
import { getShareBySlug } from "@/lib/data";
import { drhpLabel, priceLabel } from "@/lib/format";

export const alt = "Unlisted share price card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Social preview card for each share page (WhatsApp, LinkedIn, X, etc.).
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const share = await getShareBySlug((await params).slug);
  const name = share?.name ?? siteConfig.name;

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
          <div style={{ display: "flex", background: "white", color: "#0b3d91", borderRadius: 12, padding: "6px 12px" }}>OIP</div>
          {siteConfig.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 28, opacity: 0.8 }}>Unlisted share price</div>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1 }}>{name}</div>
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
