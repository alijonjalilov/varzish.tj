import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Varzish TJ", short_name: "Varzish", start_url: "/", display: "standalone",
    background_color: "#F4F1ED", theme_color: "#FF3203",
    icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
