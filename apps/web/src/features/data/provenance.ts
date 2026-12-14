/**
 * The Data page's numbers, as pure functions: what each dataset record says (size, detail, short
 * hash, state), the count of evidence tags in what the page has loaded, the worked example
 * ("sunlit 73.5 % = 6,441 of 8,760 hours") and the sites on the polar map.
 *
 * Nothing here is typed in by hand except the plain names of the four registry datasets, and
 * those are looked up by id, so an unknown dataset falls back to the registry's own title. Every
 * count comes from a response the page has already fetched.
 */
import type { Dataset, Evidence } from "@/shared/api/client";
import { NBSP } from "@/shared/lib/format";
import { polarStereographicKm } from "@/shared/lib/globe/polar";

export type Kind = Evidence["kind"];

/** The six tags from most to least trusted (the order of the ladder). */
export const LADDER_KINDS: readonly Kind[] = [
  "observation",
  "derived_product",
  "model",
  "calculation",
  "assumption",
  "placeholder",
];

const KIND_SET: ReadonlySet<string> = new Set(LADDER_KINDS);
export const isKind = (value: string): value is Kind => KIND_SET.has(value);

// ── sizes and hashes ───────────────────────────────────────────────────────────────────

/** `4.9 kB`, `29.1 MB`, `2.70 GB`: decimal units, and a small file never rounds to zero. */
export function formatBytes(bytes: number | null): string {
  if (bytes === null) return "size unknown";
  if (bytes < 1_000) return `${bytes}${NBSP}B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)}${NBSP}kB`;
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(1)}${NBSP}MB`;
  return `${(bytes / 1_000_000_000).toFixed(2)}${NBSP}GB`;
}

/** The first characters of a SHA-256: the stub shown on a card. */
export const shortHash = (sha256: string, length = 8): string => sha256.slice(0, length);

/** A 64-character hash in four rows of 16, so it can be read against another by eye. */
export function hashRows(sha256: string): string[] {
  const rows: string[] = [];
  for (let i = 0; i < sha256.length; i += 16) rows.push(sha256.slice(i, i + 16));
  return rows;
}

// ── dataset records ────────────────────────────────────────────────────────────────────

export type DatasetRecord = Pick<
  Dataset,
  | "id"
  | "title"
  | "summary"
  | "evidence_kind"
  | "provider"
  | "source_page"
  | "citation"
  | "usage"
  | "required_by"
  | "notes"
  | "files"
  | "local"
  | "acquire_command"
>;

/** Plain names and one-line jobs for the registry datasets, looked up by id. */
const PLAIN: Readonly<Record<string, { name: string; gives: string }>> = {
  "lola-ldem-75s-240m": {
    name: "LOLA regional height map",
    gives: "Moon heights for the whole polar cap. They set the skyline at every site.",
  },
  "naif-generic-kernels-lunar": {
    name: "NAIF SPICE kernels",
    gives: "Where the Sun, Earth and Moon are at any moment, and how the Moon turns.",
  },
  "nasa-svs-cgi-moon-kit": {
    name: "SVS Moon colour map",
    gives: "The Moon's colours for the 3D globe. No number comes from it.",
  },
  "pgda-lola-20mpp-80s": {
    name: "PGDA close-up height map",
    gives: "Sharp heights around a site. They set its slope and bumpiness.",
  },
};

/** `stored`: acquired, every file has a SHA-256. `remote`: read over the web, no stored copy. */
export type SourceState = "stored" | "remote" | "incomplete";

export interface SourceFile {
  name: string;
  role: string;
  bytes: number | null;
  sha256: string | null;
  present: boolean;
}

export interface SourceFacts {
  id: string;
  /** The registry's own title, kept for the evidence drawer and the file list. */
  title: string;
  name: string;
  gives: string;
  kind: Kind;
  provider: string;
  /** Metres per pixel, read from the registry title ("240 m/pixel"); null when it names none. */
  resolutionM: number | null;
  /** Southern edge of the cap, degrees (a positive number: 75 means 75°S), from the title. */
  coverageLatDeg: number | null;
  files: SourceFile[];
  /** The file whose hash the card shows: the one marked "data", else the largest. */
  main: SourceFile | null;
  hashedFiles: number;
  bytesTotal: number | null;
  bytesOnDisk: number;
  state: SourceState;
  usage: string | null;
  citation: string | null;
  sourcePage: string;
  requiredBy: string[];
  notes: string[];
  acquireCommand: string | null;
}

/** `240` from "…, 240 m/pixel", `20` from "…, 20 m/pixel (LDEM_80S…)". */
export function parseResolutionM(title: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*m\/pixel/i.exec(title);
  return match ? Number(match[1]) : null;
}

/** `75` from "75°S–90°S", `80` from "80°S–90°S". */
export function parseCoverageLatDeg(title: string): number | null {
  const match = /(\d+(?:\.\d+)?)°S\s*[–-]\s*90°S/.exec(title);
  return match ? Number(match[1]) : null;
}

export function sourceFacts(d: DatasetRecord): SourceFacts {
  const files: SourceFile[] = d.files.map((f) => ({
    name: f.name,
    role: f.role,
    bytes: f.size_bytes,
    sha256: f.sha256,
    present: f.present,
  }));
  const bySize = [...files].sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0));
  const main = files.find((f) => f.role === "data") ?? bySize[0] ?? null;
  const hashedFiles = files.filter((f) => f.sha256 !== null).length;
  const known = files.filter((f) => f.bytes !== null);
  const state: SourceState =
    d.local.status === "remote_window"
      ? "remote"
      : d.local.status === "acquired" && files.length > 0 && hashedFiles === files.length
        ? "stored"
        : "incomplete";
  const plain = PLAIN[d.id];
  return {
    id: d.id,
    title: d.title,
    name: plain?.name ?? d.title.split(",")[0]!,
    gives: plain?.gives ?? d.summary.split(". ")[0]!,
    kind: isKind(d.evidence_kind) ? d.evidence_kind : "derived_product",
    provider: d.provider,
    resolutionM: parseResolutionM(d.title),
    coverageLatDeg: parseCoverageLatDeg(d.title),
    files,
    main,
    hashedFiles,
    bytesTotal: known.length === files.length && known.length > 0 ? known.reduce((s, f) => s + (f.bytes ?? 0), 0) : null,
    bytesOnDisk: d.local.bytes_on_disk,
    state,
    usage: d.usage,
    citation: d.citation,
    sourcePage: d.source_page,
    requiredBy: d.required_by,
    notes: d.notes,
    acquireCommand: d.acquire_command,
  };
}

/** The command that re-hashes a dataset's files against the registry, next to its acquire command. */
export const verifyCommand = (f: Pick<SourceFacts, "id" | "acquireCommand">): string | null =>
  f.acquireCommand === null ? null : `uv run lunaris-data verify ${f.id}`;

/** What the evidence drawer opens for a dataset card. Built only from the registry record. */
export function sourceEvidence(f: SourceFacts): Evidence {
  return {
    kind: f.kind,
    statement: `${f.name}. ${f.gives}`,
    method: null,
    sources: [
      {
        source_id: f.id,
        title: f.title,
        url: f.sourcePage,
        sha256: f.main?.sha256 ?? null,
        citation: f.citation,
      },
    ],
    assumptions: [],
    limitations:
      f.state === "remote"
        ? ["Read in small pieces over the web and never stored whole, so there is no SHA-256 to check."]
        : f.state === "incomplete"
          ? ["Not every file is stored here with a SHA-256."]
          : ["A hash shows a stored file is unchanged since it was acquired. It does not show the source data is correct."],
  };
}

// ── counts per evidence tag ────────────────────────────────────────────────────────────

export interface TallyPart {
  count: number;
  text: string;
  /** Names of what was counted, when the text alone is not enough. */
  detail?: string;
}

export interface TagRow {
  kind: Kind;
  count: number;
  parts: TallyPart[];
}

export interface TallyInput {
  datasets?: ReadonlyArray<Pick<Dataset, "evidence_kind">>;
  sites?: { sites: readonly unknown[]; coordinate_evidence: Pick<Evidence, "kind"> };
  timeline?: {
    site: { name: string };
    horizon: { evidence: Pick<Evidence, "kind"> | null };
    sun: { geometry_evidence: Pick<Evidence, "kind">; evidence: Pick<Evidence, "kind"> };
    earth: { geometry_evidence: Pick<Evidence, "kind">; evidence: Pick<Evidence, "kind"> };
  };
}

export interface Tally {
  rows: TagRow[];
  /** One phrase for each response that was counted, for the note under the ladder. */
  scope: string[];
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * How many tagged items each tag stands behind in the responses this page has loaded: the dataset
 * records, the site positions and the evidence blocks of one site's Sun and Earth readings. Other
 * pages' numbers (Compare's scores, Terrain's slopes) are not loaded here, so they are not counted.
 */
export function evidenceTally(input: TallyInput): Tally {
  const parts = new Map<Kind, TallyPart[]>(LADDER_KINDS.map((k) => [k, []]));
  const scope: string[] = [];
  const add = (kind: string, part: TallyPart) => {
    if (isKind(kind) && part.count > 0) parts.get(kind)!.push(part);
  };

  if (input.datasets) {
    const counts = new Map<string, number>();
    for (const d of input.datasets) counts.set(d.evidence_kind, (counts.get(d.evidence_kind) ?? 0) + 1);
    for (const [kind, count] of counts) add(kind, { count, text: plural(count, "dataset", "datasets") });
    scope.push(`${input.datasets.length} dataset ${plural(input.datasets.length, "record", "records")}`);
  }
  if (input.sites) {
    const n = input.sites.sites.length;
    add(input.sites.coordinate_evidence.kind, { count: n, text: plural(n, "site position", "site positions") });
    scope.push(`${n} site ${plural(n, "position", "positions")}`);
  }
  if (input.timeline) {
    const t = input.timeline;
    const blocks: Array<[string, string | undefined]> = [
      ["horizon mask", t.horizon.evidence?.kind],
      ["Sun direction", t.sun.geometry_evidence.kind],
      ["Earth direction", t.earth.geometry_evidence.kind],
      ["Sun visibility", t.sun.evidence.kind],
      ["Earth visibility", t.earth.evidence.kind],
    ];
    const byKind = new Map<string, string[]>();
    for (const [name, kind] of blocks) if (kind) byKind.set(kind, [...(byKind.get(kind) ?? []), name]);
    for (const [kind, names] of byKind) {
      add(kind, { count: names.length, text: `${plural(names.length, "result", "results")} for ${t.site.name}`, detail: names.join(", ") });
    }
    scope.push(`${blocks.filter(([, k]) => k).length} results for ${t.site.name}`);
  }

  return {
    rows: LADDER_KINDS.map((kind) => {
      const list = parts.get(kind)!;
      return { kind, count: list.reduce((s, p) => s + p.count, 0), parts: list };
    }),
    scope,
  };
}

// ── the worked example ─────────────────────────────────────────────────────────────────

interface SummaryLike {
  visible_time_fraction: number;
  longest_hidden_s: number;
  longest_hidden_censored: boolean;
}

export interface FollowInput {
  site: { name: string };
  start_utc: string;
  end_utc: string;
  step_s: number;
  sample_count: number;
  horizon: { available: boolean; azimuth_deg: readonly number[] | null; max_range_m: number | null };
  sun: {
    terrain_visible_fraction?: readonly number[] | null;
    astronomical_visible_fraction?: readonly number[] | null;
    terrain: SummaryLike | null;
    astronomical: SummaryLike;
  };
  earth: { terrain: SummaryLike | null; astronomical: SummaryLike };
}

export interface FollowNumber {
  siteName: string;
  /** The service's own share of the period with any Sun above the skyline. */
  share: number;
  /** Readings counted from the series with any Sun above the skyline. */
  lit: number;
  /** Readings in the period (a year of hourly readings: 8,760). */
  readings: number;
  unit: "hours" | "readings";
  /** True when the count agrees with the service's share. */
  countAgrees: boolean;
  /** False when the terrain skyline is missing and a flat horizon was used. */
  skyline: boolean;
  azimuths: number | null;
  stepDeg: number | null;
  rayKm: number | null;
  /** Readings of the Sun and Earth directions in the loaded timeline. */
  directions: number;
  earthShare: number;
  longestDarkS: number;
  longestDarkCensored: boolean;
}

/**
 * Follows one number back: the sunlit share is the count of readings with any Sun above the
 * skyline. The count is made from the per-reading series; the service's share is kept beside it, so
 * a disagreement shows. Each reading stands for one step, so a period of N steps has N readings
 * (the series has one more point, the instant the period ends).
 */
export function followNumber(t: FollowInput): FollowNumber {
  const skyline = t.sun.terrain !== null;
  const summary = t.sun.terrain ?? t.sun.astronomical;
  const series = (skyline ? t.sun.terrain_visible_fraction : t.sun.astronomical_visible_fraction) ?? [];
  const readings = Math.round((Date.parse(t.end_utc) - Date.parse(t.start_utc)) / (t.step_s * 1000));
  const lit = series.slice(0, readings).filter((v) => v > 0).length;
  const fromShare = Math.round(summary.visible_time_fraction * readings);
  const earth = t.earth.terrain ?? t.earth.astronomical;
  const azimuths = t.horizon.available && t.horizon.azimuth_deg && t.horizon.azimuth_deg.length > 0 ? t.horizon.azimuth_deg.length : null;
  return {
    siteName: t.site.name,
    share: summary.visible_time_fraction,
    lit: series.length >= readings ? lit : fromShare,
    readings,
    unit: t.step_s === 3600 ? "hours" : "readings",
    countAgrees: series.length >= readings && lit === fromShare,
    skyline,
    azimuths,
    stepDeg: azimuths === null ? null : 360 / azimuths,
    rayKm: t.horizon.available && t.horizon.max_range_m !== null ? t.horizon.max_range_m / 1000 : null,
    directions: t.sample_count,
    earthShare: earth.visible_time_fraction,
    longestDarkS: summary.longest_hidden_s,
    longestDarkCensored: summary.longest_hidden_censored,
  };
}

// ── the coverage map ───────────────────────────────────────────────────────────────────

export interface MapSite {
  id: string;
  name: string;
  /** Kilometres east (+x) and north (+y) of the pole on the polar map, 0°E up and 90°E right. */
  xKm: number;
  yKm: number;
  /** Distance from the pole on the map. */
  radiusKm: number;
}

export function mapSites(sites: ReadonlyArray<{ id: string; name: string; latitude_deg: number; longitude_deg: number }>): MapSite[] {
  return sites.map((s) => {
    const { x, y } = polarStereographicKm(s.latitude_deg, s.longitude_deg);
    return { id: s.id, name: s.name, xKm: x, yKm: y, radiusKm: Math.hypot(x, y) };
  });
}

export interface MapRing {
  /** The rim as a positive southern latitude (75 means 75°S). */
  latDeg: number;
  radiusKm: number;
  resolutionM: number;
  /** "LOLA regional height map, 240 m a pixel". */
  label: string;
  datasetId: string;
}

/** One ring for each dataset that names both a cap edge and a detail, widest first. */
export function mapRings(facts: readonly SourceFacts[]): MapRing[] {
  return facts
    .filter((f) => f.coverageLatDeg !== null && f.resolutionM !== null)
    .map((f) => ({
      latDeg: f.coverageLatDeg!,
      radiusKm: polarStereographicKm(-f.coverageLatDeg!, 0).y,
      resolutionM: f.resolutionM!,
      label: `${f.name}, ${f.resolutionM}${NBSP}m a pixel`,
      datasetId: f.id,
    }))
    .sort((a, b) => b.radiusKm - a.radiusKm);
}

export interface CoverageSummary {
  total: number;
  /** The farthest site from the pole, km on the map. */
  farthestKm: number;
  /** Sites inside the innermost ring (the sharpest data). */
  insideInner: number;
  innerLatDeg: number | null;
}

export function coverageSummary(sites: readonly MapSite[], rings: readonly MapRing[]): CoverageSummary {
  const inner = rings.length > 0 ? rings[rings.length - 1]! : null;
  return {
    total: sites.length,
    farthestKm: sites.reduce((m, s) => Math.max(m, s.radiusKm), 0),
    insideInner: inner ? sites.filter((s) => s.radiusKm <= inner.radiusKm).length : 0,
    innerLatDeg: inner?.latDeg ?? null,
  };
}
