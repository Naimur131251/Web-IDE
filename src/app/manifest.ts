import type { MetadataRoute } from "next";

/** PWA manifest (Phase 12). Name stays generic until Coder picks one. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Web IDE",
    short_name: "Web IDE",
    description: "Browser-এই code লেখো, চালাও, preview দেখো — Web IDE",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#141414",
    theme_color: "#181818",
    lang: "bn",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Guest project", url: "/editor/guest", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
