import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Samriddhi — Family Vault & AI Auditor",
    short_name: "Samriddhi",
    description:
      "Privacy-first family expense tracker with zero-friction logging, OTP-gated member access, and AI coaching in ₹.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8F7F4",
    theme_color: "#0F5132",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
