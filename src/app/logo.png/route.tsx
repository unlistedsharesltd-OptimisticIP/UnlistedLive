import { ImageResponse } from "next/og";

// Square brand mark for search engines (Organization schema logo). Matches the header badge.
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0b3d91 0%, #072a66 70%, #0c7f63 100%)",
          color: "white",
          fontSize: 220,
          fontWeight: 800,
          fontFamily: "sans-serif",
        }}
      >
        VS
      </div>
    ),
    { width: 512, height: 512 },
  );
}
