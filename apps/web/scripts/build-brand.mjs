/**
 * Builds the brand files from the real data. A maintainer's tool: it is not part of `npm run build`
 * or CI, and it needs the Playwright package (not a dependency of this repo) and the live API.
 *
 *   cd apps/web
 *   LUNARIS_API_URL=https://lunarseye.onrender.com/api NODE_NO_WARNINGS=1 \
 *     NODE_PATH=$(npm root -g) node scripts/build-brand.mjs
 *
 * It reads the 27 catalogue sites, the terrain horizon of Peak near Shackleton, the sunlit share
 * of every site in 2027 and the Sun's direction at 2027-01-01 00:00 UTC from the API, and the Moon
 * colour map from public/textures/moon and the LOLA 240 m DEM from data/raw (both git-ignored;
 * `npm run data` makes them). It writes:
 *   src/shared/lib/brand/horizon-profile.ts      the skyline of the mark (36 azimuth bins)
 *   public/brand/icon-{16,32,180,512}.{svg,png}  the icon ladder
 *   public/brand/mark-*.svg                      the mark on its own: dark, light, one colour
 *   public/favicon.ico                           16 and 32 px, as PNG inside ICO
 *   public/brand/share-1200x630.png              the picture a pasted link shows
 * Colours come from src/app/tokens.css, never from this file. Node loads mark.ts as it is.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { loadDem, shade } from "./brand-moon.mjs";
import { shareHtml } from "./brand-share.mjs";
import { BRAND } from "../src/shared/brand.ts";
import { CSS_TOKENS, horizonBins, mapRadiusKm, markSvg, tileSvg } from "../src/shared/lib/brand/mark.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(WEB, "public", "brand");
const API = (process.env.LUNARIS_API_URL ?? "https://lunarseye.onrender.com/api").replace(/\/$/, "");
const HORIZON_SITE = "Peak near Shackleton";
const SHADE = { size: 1048, gain: 3, ambient: 0.07, colourGain: 1.7 }; // 2x the 524 px disc, then scaled down
const YEAR = "start_utc=2027-01-01T00:00:00Z&end_utc=2028-01-01T00:00:00Z&step_s=3600";

async function get(path) {
  const response = await fetch(`${API}${path}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

// ── colours: read from tokens.css ──────────────────────────────────────────────────────
const css = readFileSync(join(WEB, "src/app/tokens.css"), "utf8");
const rootBlock = css.slice(css.indexOf(":root"), css.indexOf("/* ── 2. SCALE TOKENS"));
const colour = (name) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(rootBlock);
  if (!m) throw new Error(`token --${name} not found in tokens.css`);
  return m[1];
};
const allColours = Object.fromEntries(
  [...rootBlock.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]),
);
const tokens = {
  plate: colour("plate"), panel: colour("panel"), raised: colour("panel-raised"), hover: colour("hover"),
  fg: colour("fg"), fgHot: colour("fg-hot"), fgPress: colour("fg-press"), lineStrong: colour("line-strong"),
  control: colour("control-line"), sun: colour("sun"), horizon: colour("horizon"), ground: colour("terrain-fill"),
};
if (Object.keys(CSS_TOKENS).some((k) => !(k in tokens))) throw new Error("token map out of step with mark.ts");

// ── data ───────────────────────────────────────────────────────────────────────────────
const { sites } = await get("/v1/sites");
console.log(`${sites.length} sites`);
const horizonSite = sites.find((s) => s.name === HORIZON_SITE);
if (!horizonSite) throw new Error(`site "${HORIZON_SITE}" not in the catalogue`);
const timeline = await get(
  `/v1/sites/${horizonSite.id}/timeline?start_utc=2027-01-01T00:00:00Z&end_utc=2027-01-31T00:00:00Z&step_s=21600`,
);
const hz = timeline.horizon;
if (!hz.available || !hz.azimuth_deg || !hz.elevation_deg) throw new Error("no terrain horizon for the site");
const bins = horizonBins(hz.azimuth_deg, hz.elevation_deg, 36).map((v) => Math.round(v * 1000) / 1000);
if (bins.some((v) => !Number.isFinite(v))) throw new Error("a horizon bin has no sample");

const sunlit = new Map();
for (let i = 0; i < sites.length; i += 10) {
  const ids = sites.slice(i, i + 10).map((s) => s.id);
  const comparison = await get(`/v1/compare?site_ids=${ids.join(",")}&${YEAR}`);
  for (const row of comparison.rows) {
    const v = row.cells.sun_illuminated_fraction?.value;
    if (typeof v === "number") sunlit.set(row.site_id, v);
  }
}
if (sunlit.size !== sites.length) throw new Error(`sunlit share for ${sunlit.size} of ${sites.length} sites`);
const sun = await get("/v1/ephemeris/sun?start_utc=2027-01-01T00:00:00Z&end_utc=2027-01-01T01:00:00Z&step_s=3600");
const sunDir = sun.direction_moon_me[0];
const subsolarLon = sun.subsolar_longitude_deg[0];
console.log(`sunlit ${Math.min(...sunlit.values()).toFixed(3)} to ${Math.max(...sunlit.values()).toFixed(3)}; sub-solar ${subsolarLon.toFixed(1)} E`);

// ── the skyline file ───────────────────────────────────────────────────────────────────
const profilePath = join(WEB, "src/shared/lib/brand/horizon-profile.ts");
const old = readFileSync(profilePath, "utf8");
const rows = [];
for (let i = 0; i < bins.length; i += 19) rows.push("  " + bins.slice(i, i + 19).join(", ") + ",");
writeFileSync(
  profilePath,
  old.replace(/(HORIZON_BINS_DEG: readonly number\[\] = \[\n)[\s\S]*?(\n\];)/, `$1${rows.join("\n")}$2`),
);

// ── the icon ladder and the marks, as SVG ──────────────────────────────────────────────
mkdirSync(OUT, { recursive: true });
const dataOpts = { tokens, horizon: bins, sites, id: "b" };
const icons = {
  16: tileSvg({ ...dataOpts, size: 16, scale: 1, label: `${BRAND} icon` }),
  32: tileSvg({ ...dataOpts, size: 32, scale: 1, label: `${BRAND} icon` }),
  180: tileSvg({ ...dataOpts, size: 180, full: true, label: `${BRAND} icon` }),
  512: tileSvg({ ...dataOpts, size: 512, label: `${BRAND} icon` }),
};
for (const [px, svg] of Object.entries(icons)) writeFileSync(join(OUT, `icon-${px}.svg`), svg + "\n");
const marks = {
  "mark-dark": { theme: "dark" },
  "mark-light": { theme: "light" },
  "mark-mono-light": { theme: "mono", ink: tokens.plate },
  "mark-mono-dark": { theme: "mono", ink: tokens.fg },
};
for (const [name, opts] of Object.entries(marks)) {
  writeFileSync(join(OUT, `${name}.svg`), markSvg({ ...dataOpts, ...opts, detail: "full", box: "tight", size: 412, label: `${BRAND} mark` }) + "\n");
}

// ── terrain light for the share picture ────────────────────────────────────────────────
const dem = loadDem(join(WEB, "../../data/raw/lola-ldem-75s-240m/LDEM_75S_240M.IMG"), join(WEB, "../../data/raw/lola-ldem-75s-240m/LDEM_75S_240M.LBL"));
const t0 = Date.now();
const shading = shade(dem, sunDir, { size: SHADE.size, mapKm: mapRadiusKm(-80), gain: SHADE.gain, ambient: SHADE.ambient });
console.log(`shaded ${SHADE.size}x${SHADE.size} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ── PNG files, the share picture ───────────────────────────────────────────────────────
const browser = await chromium.launch();
try {
  const png = {};
  for (const [px, svg] of Object.entries(icons)) {
    const page = await browser.newPage({ viewport: { width: +px, height: +px }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
    png[px] = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: +px, height: +px } });
    writeFileSync(join(OUT, `icon-${px}.png`), png[px]);
    await page.close();
  }
  writeFileSync(join(WEB, "public", "favicon.ico"), ico([png[16], png[32]], [16, 32]));

  const lats = sites.map((s) => Math.abs(s.latitude_deg));
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(
    shareHtml({
      colours: allColours,
      sites: sites.map((s) => ({ name: s.name, latitude_deg: s.latitude_deg, longitude_deg: s.longitude_deg, sunlit: sunlit.get(s.id) })),
      shade: { ...SHADE, b64: Buffer.from(shading).toString("base64") },
      subsolarLon,
      sunlitMin: Math.min(...sunlit.values()),
      sunlitMax: Math.max(...sunlit.values()),
      latMin: Math.min(...lats),
      latMax: Math.max(...lats),
      bins,
      tokens,
      fonts: Object.fromEntries(
        ["IBMPlexMono-Regular", "IBMPlexMono-SemiBold", "IBMPlexSans-Regular", "IBMPlexSans-Medium"].map((f) => [
          f,
          readFileSync(join(WEB, `src/app/fonts/${f}.woff2`)).toString("base64"),
        ]),
      ),
      texture: "data:image/jpeg;base64," + readFileSync(join(WEB, "public/textures/moon/moon-color.jpg")).toString("base64"),
    }),
  );
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  await page.screenshot({ path: join(OUT, "share-1200x630.png"), clip: { x: 0, y: 0, width: 1200, height: 630 } });
} finally {
  await browser.close();
}

/** A .ico that holds PNG images (Windows Vista and every browser read it). */
function ico(images, sizes) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach((img, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(sizes[i] % 256, at);
    head.writeUInt8(sizes[i] % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(img.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += img.length;
  });
  return Buffer.concat([head, ...images]);
}
console.log("done");
