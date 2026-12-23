import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dry Way Home",
    short_name: "Dry Way",
    description: "See if the walk to school crosses a flood zone, and keep a family plan that opens with no internet.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffdcc0",
    theme_color: "#ffdcc0",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
