import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shivie's Healing & Counselling — Dr. Shivie Gupta | Voice-Only Counselling & Reiki",
    short_name: "Shivie's Healing & Counselling",
    description:
      "Shivie's Healing & Counselling: Confidential voice-only counselling, distance Reiki healing by Dr. Shivie Gupta (~35 years experience), and Tarot card readings by Arpita Gupta.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF8F1",
    theme_color: "#FBF8F1",
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
