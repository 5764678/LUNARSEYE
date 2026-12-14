# Brand files

One mark: an eye drawn from the real south-polar map. The iris reaches 80° S, the ring is 85° S,
the pupil is everything poleward of 88° S, the dots are the 27 catalogue sites at their map
positions (0° E up, 90° E right), the lower lid is the terrain horizon of Peak near Shackleton
(CALC, 36 azimuth bins) and the crescent is the Sun. The skyline height is stretched for looks;
the azimuth spacing is real. The Sun's gold (`--sun`) is the only brand colour; everything else is
the neutral chrome from `tokens.css`.

| Code | What it is |
| --- | --- |
| `src/shared/lib/brand/mark.ts` | The geometry and the three cuts (pure, tested) |
| `src/shared/lib/brand/horizon-profile.ts` | The 36 skyline bins (written by the script) |
| `src/shared/ui/brand-mark.tsx` | `<BrandMark>`, the inline SVG used in the top bar |
| `src/shared/brand.ts`, `brand-meta.ts` | The name, tagline, description, share image and site address |
| `scripts/build-brand.mjs` | Rebuilds everything in `public/brand/` and `public/favicon.ico` |

Three cuts, chosen by the size the eye is drawn at: tiny (16 to 34 px: lids, iris, crescent, pupil),
mid (35 to 100 px: adds the skyline), full (over 100 px: adds the 85° S ring and the 27 dots).

Rules: clear space is one iris radius on every side. Below 16 px wide use the wordmark alone.
Do not use a blue crescent (blue means Earth), do not stretch it, do not put it on the Sun's gold.
Dark tile is the default; light tile and one-colour versions are in `public/brand/mark-*.svg`.

Rebuild (needs the live API, Playwright, `npm run data` for the Moon texture and the LOLA DEM):

    cd apps/web
    LUNARIS_API_URL=https://lunarseye.onrender.com/api NODE_NO_WARNINGS=1 \
      NODE_PATH=$(npm root -g) node scripts/build-brand.mjs

The share picture (`share-1200x630.png`) is an ILLUSTRATION: NASA SVS colour map, shaded with the
LOLA 240 m terrain and the real Sun of 2027-01-01 00:00 UTC (SPICE), exposure boosted ×3. The dots are
DEM tile centres, not landing points; their colour is the 2027 sunlit share from `/v1/compare` (CALC).
The Moon colour map's projection is ASSUMED equirectangular (see `public/textures/moon/manifest.json`).
