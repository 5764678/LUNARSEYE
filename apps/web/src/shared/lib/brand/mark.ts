/**
 * The brand mark: an eye drawn from the real south-polar map. No React, no imports, so the
 * icon script can load this file as it is (Node strips the types) and the page and the PNG
 * files cannot drift apart.
 *
 *   iris         the polar map down to 80 deg S, true scale at the pole (radius 52 mark units)
 *   ring         85 deg S
 *   pupil        everything poleward of 88 deg S, at the same scale
 *   dots         the catalogue sites at their map positions (0 deg E up, 90 deg E right)
 *   lower lid    the terrain horizon of one site, 36 azimuth bins (see horizon-profile.ts)
 *   crescent     the Sun, in --sun: the only brand colour
 *
 * Positions and ring radii are computed; the skyline height is a stylised stretch (the
 * azimuth spacing is real), the crescent is a drawing and the pupil is not to scale in the
 * small cuts. A lunar reference radius of 1737.4 km is the one number copied from
 * `selenographic.ts`; mark.test.ts holds the two together.
 */

export const LUNAR_RADIUS_KM = 1737.4;

/** Distance from the pole on the polar-stereographic map plane, km (true scale at the pole). */
export function mapRadiusKm(latDeg: number): number {
  const colat = ((latDeg + 90) * Math.PI) / 180;
  return 2 * LUNAR_RADIUS_KM * Math.tan(colat / 2);
}

export type MarkTheme = "dark" | "light" | "mono";
/** tiny: 16 to 34 px (lids, iris, crescent, pupil). mid: 35 to 100 px (adds the skyline).
 *  full: over 100 px (adds the 85 deg S ring and the catalogue dots). */
export type MarkDetail = "tiny" | "mid" | "full";

export const detailFor = (px: number): MarkDetail => (px <= 34 ? "tiny" : px <= 100 ? "mid" : "full");

/** Mark units: the square viewBox is 240, the eye is centred on (120, 120). */
export const BOX = 240;
export const CENTRE = 120;
export const IRIS_R = 52;
export const ALMOND = "M20,120 C62,35 178,35 220,120 C178,205 62,205 20,120 Z";
/** A tight crop of the eye (aspect 1.47), used for the top bar and lockups. */
export const TIGHT_BOX = { x: 17, y: 50, w: 206, h: 140 } as const;

/** Mark units per kilometre of the map plane: the 80 deg S ring is the iris edge. */
export const UNITS_PER_KM = IRIS_R / mapRadiusKm(-80);
export const RING_85_R = UNITS_PER_KM * mapRadiusKm(-85);
export const PUPIL_88_R = UNITS_PER_KM * mapRadiusKm(-88);

interface DetailSpec {
  lid: number;
  irisR: number;
  rim: number;
  ring85: boolean;
  pupil: number;
  dots: boolean;
  skyBins: number;
  skyY: number;
  skyAmp: number;
  skyW: number;
  crescent: number;
}

const DETAIL: Record<MarkDetail, DetailSpec> = {
  full: { lid: 6.5, irisR: IRIS_R, rim: 2.2, ring85: true, pupil: PUPIL_88_R, dots: true, skyBins: 36, skyY: 150, skyAmp: 9, skyW: 2.4, crescent: 6.5 },
  mid: { lid: 9, irisR: IRIS_R, rim: 3.2, ring85: false, pupil: 13, dots: false, skyBins: 9, skyY: 150, skyAmp: 8, skyW: 3.6, crescent: 11 },
  tiny: { lid: 16, irisR: 38, rim: 0, ring85: false, pupil: 14, dots: false, skyBins: 0, skyY: 0, skyAmp: 0, skyW: 0, crescent: 17 },
};

const f = (v: number): string => v.toFixed(2).replace(/\.?0+$/, "");
const norm = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

function arcFlags(c: readonly [number, number], s: readonly [number, number], e: readonly [number, number], m: readonly [number, number]) {
  const ang = (p: readonly [number, number]) => Math.atan2(p[1] - c[1], p[0] - c[0]);
  const as = ang(s);
  const dE = norm(ang(e) - as);
  const dM = norm(ang(m) - as);
  const pos = dM < dE;
  return { large: (pos ? dE : 2 * Math.PI - dE) > Math.PI ? 1 : 0, sweep: pos ? 1 : 0 };
}

/** A thin crescent: disc(c, r) minus disc(c + d, r). It sits on the side opposite to d. */
export function crescentPath(cx: number, cy: number, r: number, dx: number, dy: number): string {
  const dl = Math.hypot(dx, dy);
  const ux = dx / dl;
  const uy = dy / dl;
  const h = Math.sqrt(r * r - (dl * dl) / 4);
  const mx = cx + dx / 2;
  const my = cy + dy / 2;
  const p1 = [mx - uy * h, my + ux * h] as const;
  const p2 = [mx + uy * h, my - ux * h] as const;
  const a1 = arcFlags([cx, cy], p1, p2, [cx - ux * r, cy - uy * r]);
  const a2 = arcFlags([cx + dx, cy + dy], p2, p1, [cx + dx - ux * r, cy + dy - uy * r]);
  return `M${f(p1[0])},${f(p1[1])}A${r},${r} 0 ${a1.large} ${a1.sweep} ${f(p2[0])},${f(p2[1])}A${r},${r} 0 ${a2.large} ${a2.sweep} ${f(p1[0])},${f(p1[1])}Z`;
}

// ── the skyline ────────────────────────────────────────────────────────────────────────

/**
 * Horizon mask (azimuth and elevation, degrees) to `bins` equal azimuth bins, each the highest
 * elevation inside it. Bin 0 starts at azimuth 0 (north). Samples with a non-finite value are
 * skipped; a bin with no sample is NaN.
 */
export function horizonBins(az: readonly number[], el: readonly number[], bins: number): number[] {
  const out = new Array<number>(bins).fill(-Infinity);
  const n = Math.min(az.length, el.length);
  for (let i = 0; i < n; i++) {
    const a = az[i]!;
    const e = el[i]!;
    if (!Number.isFinite(a) || !Number.isFinite(e)) continue;
    const b = Math.min(bins - 1, Math.floor((((a % 360) + 360) % 360) / (360 / bins)));
    if (e > out[b]!) out[b] = e;
  }
  return out.map((v) => (v === -Infinity ? NaN : v));
}

/** Rotate `values` so the highest one lands at `at` (0..1) of the way along; ties keep the first. */
export function alignPeak(values: readonly number[], at: number): number[] {
  if (values.length === 0) return [];
  let peak = 0;
  for (let i = 1; i < values.length; i++) if (values[i]! > values[peak]!) peak = i;
  const target = Math.round(at * (values.length - 1));
  const shift = (((target - peak) % values.length) + values.length) % values.length;
  return values.map((_, i) => values[(i - shift + values.length) % values.length]!);
}

/** Merge neighbouring bins by their maximum: 36 bins of 10 deg become 9 bins of 40 deg. */
export function poolMax(values: readonly number[], bins: number): number[] {
  if (bins <= 0 || values.length % bins !== 0) return [];
  const per = values.length / bins;
  return Array.from({ length: bins }, (_, b) => Math.max(...values.slice(b * per, (b + 1) * per)));
}

/** Min-max to 0..1; all-equal values give 0.5. */
export function unitRange(values: readonly number[]): number[] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return values.map((v) => (hi > lo ? (v - lo) / (hi - lo) : 0.5));
}

/** Skyline heights, 0..1, for a cut: null when the cut has no skyline. `degrees` are 36 bins of 10 deg. */
export function skylineFor(degrees: readonly number[], detail: MarkDetail): number[] | null {
  const bins = DETAIL[detail].skyBins;
  if (bins === 0 || degrees.length === 0 || degrees.some((v) => !Number.isFinite(v))) return null;
  const aligned = alignPeak(degrees, 0.3);
  return unitRange(bins === degrees.length ? aligned : poolMax(aligned, bins));
}

// ── the dots ───────────────────────────────────────────────────────────────────────────

export interface MarkSiteInput {
  latitude_deg: number;
  longitude_deg: number;
}
export interface MarkDot {
  x: number;
  y: number;
}

/** Catalogue sites to mark units on the polar map: 0 deg E up, 90 deg E right. */
export function sitesToMark(sites: readonly MarkSiteInput[]): MarkDot[] {
  return sites.map((s) => {
    const rho = UNITS_PER_KM * mapRadiusKm(s.latitude_deg);
    const lon = (s.longitude_deg * Math.PI) / 180;
    return { x: CENTRE + rho * Math.sin(lon), y: CENTRE - rho * Math.cos(lon) };
  });
}

// ── drawing ────────────────────────────────────────────────────────────────────────────

/** The colours the mark uses. Components pass CSS variables; the icon script passes the hex values. */
export interface MarkTokens {
  plate: string;
  panel: string;
  raised: string;
  hover: string;
  fg: string;
  fgHot: string;
  fgPress: string;
  lineStrong: string;
  control: string;
  sun: string;
  horizon: string;
  ground: string;
}

export const CSS_TOKENS: MarkTokens = {
  plate: "var(--plate)",
  panel: "var(--panel)",
  raised: "var(--panel-raised)",
  hover: "var(--hover)",
  fg: "var(--fg)",
  fgHot: "var(--fg-hot)",
  fgPress: "var(--fg-press)",
  lineStrong: "var(--line-strong)",
  control: "var(--control-line)",
  sun: "var(--sun)",
  horizon: "var(--horizon)",
  ground: "var(--terrain-fill)",
};

type Attrs = Record<string, string | number>;
/** A tiny element tree, drawn by React in the page and written out as text for the files. */
export interface MarkNode {
  tag: string;
  attrs: Attrs;
  children?: MarkNode[];
}
const el = (tag: string, attrs: Attrs, children?: MarkNode[]): MarkNode => ({ tag, attrs, children });

export interface MarkOptions {
  /** Unique per drawing on a page: it names the clip path and the gradient. */
  id?: string;
  theme?: MarkTheme;
  detail?: MarkDetail;
  /** 36 azimuth bins of horizon elevation, degrees (horizon-profile.ts). Left out: no skyline. */
  horizon?: readonly number[] | null;
  /** Catalogue sites; drawn in the full cut only. */
  sites?: readonly MarkSiteInput[] | null;
  tokens?: MarkTokens;
  /** The one ink of the mono theme. */
  ink?: string;
}

interface Colours {
  lid: string;
  inner: string;
  irisA: string;
  irisB: string;
  rim: string;
  ring: string;
  pupil: string;
  pupilRing: string | null;
  dots: string;
  crescent: string;
  ground: string;
  sky: string;
}

function coloursFor(theme: MarkTheme, T: MarkTokens, ink: string): Colours {
  if (theme === "mono") {
    return { lid: ink, inner: "none", irisA: "none", irisB: "none", rim: ink, ring: ink, pupil: "none", pupilRing: ink, dots: ink, crescent: ink, ground: ink, sky: ink };
  }
  if (theme === "dark") {
    return { lid: T.fg, inner: T.panel, irisA: T.hover, irisB: T.raised, rim: T.control, ring: T.control, pupil: T.plate, pupilRing: T.fgPress, dots: T.fgHot, crescent: T.sun, ground: T.ground, sky: T.horizon };
  }
  return { lid: T.plate, inner: T.fgHot, irisA: T.lineStrong, irisB: T.plate, rim: T.plate, ring: T.control, pupil: T.plate, pupilRing: T.fgPress, dots: T.fgHot, crescent: T.sun, ground: T.ground, sky: T.horizon };
}

/** The inside of the mark (no outer svg), in the 240 unit box. */
export function markNodes(opts: MarkOptions = {}): MarkNode[] {
  const { id = "m", theme = "dark", detail = "full", horizon = null, sites = null, tokens = CSS_TOKENS, ink = "currentColor" } = opts;
  const D = DETAIL[detail];
  const C = coloursFor(theme, tokens, ink);
  const mono = theme === "mono";
  const clipId = `lm-clip-${id}`;
  const gradId = `lm-iris-${id}`;
  const cd = D.crescent / Math.SQRT2;

  const defs = [el("clipPath", { id: clipId }, [el("path", { d: ALMOND })])];
  if (!mono) {
    defs.push(
      el("radialGradient", { id: gradId, cx: "50%", cy: "42%", r: "62%" }, [
        el("stop", { offset: 0, stopColor: C.irisA }),
        el("stop", { offset: 1, stopColor: C.irisB }),
      ]),
    );
  }

  const inside: MarkNode[] = [];
  if (!mono) inside.push(el("circle", { cx: CENTRE, cy: CENTRE, r: D.irisR, fill: `url(#${gradId})` }));
  if (D.rim) inside.push(el("circle", { cx: CENTRE, cy: CENTRE, r: D.irisR - D.rim / 2, fill: "none", stroke: C.rim, strokeWidth: D.rim }));
  if (!mono && D.ring85) {
    inside.push(el("circle", { cx: CENTRE, cy: CENTRE, r: Number(f(RING_85_R)), fill: "none", stroke: C.ring, strokeWidth: 1.1, strokeOpacity: 0.7 }));
  }
  inside.push(el("path", { d: crescentPath(CENTRE, CENTRE, D.irisR, -cd, cd), fill: C.crescent }));
  inside.push(
    el("circle", { cx: CENTRE, cy: CENTRE, r: Number(f(D.pupil)), fill: C.pupil, ...(C.pupilRing && detail !== "tiny" ? { stroke: C.pupilRing, strokeWidth: 1.6 } : {}) }),
  );
  // The dots go over the pupil, so every catalogue site shows, the ones inside 88 deg S too (the
  // one-colour theme draws the pupil as an outline for the same reason).
  if (D.dots && sites) {
    for (const p of sitesToMark(sites)) inside.push(el("circle", { cx: Number(f(p.x)), cy: Number(f(p.y)), r: 1.3, fill: C.dots }));
  }
  const sky = skylineFor(horizon ?? [], detail);
  if (sky) {
    const x0 = 6;
    const x1 = 234;
    const pts = sky.map((v, i) => [x0 + ((x1 - x0) * i) / (sky.length - 1), D.skyY - D.skyAmp * (v - 0.5) * 2] as const);
    const line = "M" + pts.map((p) => `${f(p[0])},${f(p[1])}`).join("L");
    inside.push(el("path", { d: `${line}L${x1},240L${x0},240Z`, fill: C.ground }));
    if (!mono) inside.push(el("path", { d: line, fill: "none", stroke: C.sky, strokeWidth: D.skyW, strokeLinejoin: "round", strokeLinecap: "round" }));
  }

  return [
    el("defs", {}, defs),
    ...(mono ? [] : [el("path", { d: ALMOND, fill: C.inner })]),
    el("g", { clipPath: `url(#${clipId})` }, inside),
    el("path", { d: ALMOND, fill: "none", stroke: C.lid, strokeWidth: D.lid, strokeLinejoin: "round" }),
  ];
}

// ── writing files ──────────────────────────────────────────────────────────────────────

const ATTR_NAME: Record<string, string> = {
  clipPath: "clip-path",
  strokeWidth: "stroke-width",
  strokeOpacity: "stroke-opacity",
  strokeLinejoin: "stroke-linejoin",
  strokeLinecap: "stroke-linecap",
  stopColor: "stop-color",
};

export function nodeToString(node: MarkNode): string {
  const attrs = Object.entries(node.attrs)
    .map(([k, v]) => ` ${ATTR_NAME[k] ?? k}="${v}"`)
    .join("");
  const kids = node.children?.map(nodeToString).join("") ?? "";
  return kids ? `<${node.tag}${attrs}>${kids}</${node.tag}>` : `<${node.tag}${attrs}/>`;
}

const ROOT = (viewBox: string, w: number, h: number, label: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${f(w)}" height="${f(h)}" role="img" aria-label="${label}">${body}</svg>`;

/** The mark alone as an SVG file. `box` "tight" crops to the eye. */
export function markSvg(opts: MarkOptions & { size?: number; box?: "square" | "tight"; label?: string } = {}): string {
  const { size = 96, box = "square", label = "mark", ...rest } = opts;
  const body = markNodes(rest).map(nodeToString).join("");
  if (box === "tight") {
    const { x, y, w, h } = TIGHT_BOX;
    return ROOT(`${x} ${y} ${w} ${h}`, size, (size * h) / w, label, body);
  }
  return ROOT(`0 0 ${BOX} ${BOX}`, size, size, label, body);
}

export interface TileOptions extends MarkOptions {
  size?: number;
  /** Mark size relative to the tile. */
  scale?: number;
  /** Corner radius as a share of the tile; 0 with `full` (iOS rounds the corners itself). */
  radius?: number;
  full?: boolean;
  label?: string;
}

/** The mark on a square tile: a favicon or an app icon. Dark tiles use --plate, light tiles --fg-hot. */
export function tileSvg(opts: TileOptions = {}): string {
  const { size = 64, scale = 0.8, radius = 0.22, full = false, label = "icon", theme = "dark", tokens = CSS_TOKENS, ...rest } = opts;
  const detail = rest.detail ?? detailFor(size * scale);
  const bg = theme === "dark" ? tokens.plate : tokens.fgHot;
  const edge = theme === "dark" ? tokens.lineStrong : tokens.fgPress;
  const rx = full ? 0 : radius * BOX;
  const parts = [el("rect", { width: BOX, height: BOX, rx, fill: bg })];
  if (!full && size >= 32) {
    parts.push(el("rect", { x: 0.75, y: 0.75, width: BOX - 1.5, height: BOX - 1.5, rx: Math.max(0, rx - 0.75), fill: "none", stroke: edge, strokeWidth: 1.5 }));
  }
  parts.push(el("g", { transform: `translate(120 120) scale(${scale}) translate(-120 -120)` }, markNodes({ ...rest, theme, detail, tokens })));
  return ROOT(`0 0 ${BOX} ${BOX}`, size, size, label, parts.map(nodeToString).join(""));
}
