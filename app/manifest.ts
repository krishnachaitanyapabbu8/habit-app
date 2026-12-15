import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Daily Arc",
    short_name: "Daily Arc",
    description: "Daily Arc: habits, tasks and a countdown to the big day.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f8",
    theme_color: "#0f766e",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
