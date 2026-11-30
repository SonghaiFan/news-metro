import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "News Metro",
    short_name: "News Metro",
    description: "Turn news coverage into an explorable and editable metro map.",
    start_url: "/",
    display: "standalone",
    background_color: "#f9f9f9",
    theme_color: "#f9f9f9",
    icons: [
      { src: "/brand/newsmetro-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/newsmetro-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/newsmetro-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
