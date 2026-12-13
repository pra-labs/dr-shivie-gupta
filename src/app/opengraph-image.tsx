import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Shivie's Healing & Counselling — Dr. Shivie Gupta";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#FBF8F1",
          padding: "0 90px",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 120,
            height: 120,
            borderRadius: 60,
            background: "#E8F0E6",
            border: "4px solid #C5A059",
            marginBottom: 44,
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 700,
            color: "#4F6B52",
            textAlign: "center",
            lineHeight: 1.1,
          }}
        >
          Shivie&apos;s Healing &amp; Counselling
        </div>
        <div
          style={{
            display: "flex",
            width: 160,
            height: 4,
            background: "#C5A059",
            margin: "36px 0",
          }}
        />
        <div style={{ display: "flex", fontSize: 38, color: "#4A5D4A" }}>
          Dr. Shivie Gupta
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 30,
            color: "#5E6F5C",
            marginTop: 18,
            textAlign: "center",
          }}
        >
          Phone counselling • Distance Reiki • Tarot — Hindi &amp; English
        </div>
      </div>
    ),
    { ...size },
  );
}
