import type { MetadataRoute } from "next";
import { ORGANIZATION } from "@/config/organization";
import { en } from "@/lib/i18n/en";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: ORGANIZATION.name,
    short_name: ORGANIZATION.name,
    description:
      ORGANIZATION.full_name?.trim() ||
      ORGANIZATION.tagline?.trim() ||
      en.app.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#15803d",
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
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
