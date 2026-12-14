import { BRAND, TAGLINE } from "./brand";

/** The sentence a search result and a pasted link show under the title. */
export const DESCRIPTION =
  "Sun and Earth geometry, terrain-aware sunlight and Earth line of sight for cited lunar south-pole sites, with the evidence behind every number.";

export const PAGE_TITLE = `${BRAND} — ${TAGLINE}`;

/** The picture a pasted link shows (public/brand/share-1200x630.png, made by scripts/build-brand.mjs). */
export const SHARE_IMAGE = {
  url: "/brand/share-1200x630.png",
  width: 1200,
  height: 630,
  alt: `${BRAND}: the Moon's south pole seen from above, with the 27 cited candidate sites marked.`,
} as const;

/** The address the service answers on (docs/round2/DEPLOY.md). */
export const PRIMARY_URL = "https://lunarseye.onrender.com";

/**
 * The base for the share picture's absolute address. `NEXT_PUBLIC_SITE_URL` wins (another host,
 * a preview); a production build otherwise uses the primary address; development uses localhost.
 * A value that is not a web address is ignored.
 */
export function siteBase(env: { NEXT_PUBLIC_SITE_URL?: string; NODE_ENV?: string }): URL {
  const fallback = env.NODE_ENV === "production" ? PRIMARY_URL : "http://localhost:3000";
  for (const candidate of [env.NEXT_PUBLIC_SITE_URL, fallback]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return url;
    } catch {
      /* not an address: try the next */
    }
  }
  return new URL("http://localhost:3000");
}
