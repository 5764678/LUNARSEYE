import type { MetadataRoute } from "next";

import { BRAND, TAGLINE } from "@/shared/brand";
import { DESCRIPTION } from "@/shared/brand-meta";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND,
    short_name: BRAND,
    description: `${TAGLINE}. ${DESCRIPTION}`,
    start_url: "/",
    display: "browser",
    icons: [
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-180.png", sizes: "180x180", type: "image/png" },
      { src: "/brand/icon-32.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
