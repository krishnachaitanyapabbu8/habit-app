import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Daily habits",
    short_name: "Habits",
    description: "Personal habit tracker, tasks and wedding countdown.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f8",
    theme_color: "#1d6f8c",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
