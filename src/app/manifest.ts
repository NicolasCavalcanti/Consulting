import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "Cavalcanti Consulting", short_name: "Cavalcanti", start_url: "/", display: "browser", background_color: "#FBF7F2", theme_color: "#02294F", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }] };
}
