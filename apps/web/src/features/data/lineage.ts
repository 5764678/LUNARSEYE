/**
 * The lineage diagram, as data: which NASA file feeds which product, which product feeds which
 * page, the words on each box, and the geometry of the lines between them. No React, no DOM.
 *
 * What stays fixed is the graph (the edges name the steps the evidence blocks state: ray march,
 * SPICE, resample, lat/lon conversion). What changes with the data is the text in the boxes:
 * every count is read from a loaded response, and a box whose response has not arrived just
 * leaves the count out.
 */
import { durationParts } from "@/shared/lib/answers";
import { NBSP } from "@/shared/lib/format";

import { parseResolutionM, type FollowNumber, type Kind, type SourceFacts } from "./provenance";

export type ColumnId = "source" | "product" | "combine" | "view";

/** Left-to-right order of the columns. */
export const COLUMNS: readonly ColumnId[] = ["source", "product", "combine", "view"];

/** The loaded evidence block that stands behind a box, if one is loaded on this page. */
export type EvidenceKey = "horizon" | "sunDirection" | "sunVisibility" | "positions";

export interface NodeSpec {
  id: string;
  column: ColumnId;
  /** First grid row (1-based) and the number of rows the box spans. */
  row: number;
  span: number;
  /** Registry id of the dataset a source box stands for. */
  datasetId?: string;
  /** The tag shown until the loaded evidence says otherwise. */
  defaultKind?: Kind;
  evidenceKey?: EvidenceKey;
}

export interface EdgeSpec {
  from: string;
  to: string;
  /** The step, in a few plain words. */
  verb?: string;
  /** On the path of the number being followed. */
  trace?: boolean;
}

export const NODES: readonly NodeSpec[] = [
  { id: "pgda", column: "source", row: 1, span: 1, datasetId: "pgda-lola-20mpp-80s" },
  { id: "ldem", column: "source", row: 2, span: 2, datasetId: "lola-ldem-75s-240m" },
  { id: "naif", column: "source", row: 4, span: 1, datasetId: "naif-generic-kernels-lunar" },
  { id: "svs", column: "source", row: 5, span: 1, datasetId: "nasa-svs-cgi-moon-kit" },
  { id: "catalogue", column: "source", row: 6, span: 1, defaultKind: "derived_product", evidenceKey: "positions" },
  { id: "slope", column: "product", row: 1, span: 1, defaultKind: "calculation" },
  { id: "grid", column: "product", row: 2, span: 1, defaultKind: "derived_product" },
  { id: "horizon", column: "product", row: 3, span: 1, defaultKind: "calculation", evidenceKey: "horizon" },
  { id: "sunearth", column: "product", row: 4, span: 1, defaultKind: "model", evidenceKey: "sunDirection" },
  { id: "globe", column: "product", row: 5, span: 1, defaultKind: "derived_product" },
  { id: "pins", column: "product", row: 6, span: 1, defaultKind: "derived_product", evidenceKey: "positions" },
  { id: "visibility", column: "combine", row: 3, span: 2, defaultKind: "calculation", evidenceKey: "sunVisibility" },
  { id: "terrain", column: "view", row: 1, span: 2 },
  { id: "illumination", column: "view", row: 3, span: 1 },
  { id: "compare", column: "view", row: 4, span: 1 },
  { id: "overview", column: "view", row: 5, span: 2 },
];

export const EDGES: readonly EdgeSpec[] = [
  { from: "pgda", to: "slope", verb: "slope" },
  { from: "ldem", to: "grid", verb: "resample" },
  { from: "ldem", to: "horizon", verb: "trace rays", trace: true },
  { from: "naif", to: "sunearth", verb: "SPICE", trace: true },
  { from: "svs", to: "globe", verb: "resize" },
  { from: "catalogue", to: "pins", verb: "lat / lon" },
  { from: "horizon", to: "visibility", trace: true },
  { from: "sunearth", to: "visibility", trace: true },
  { from: "slope", to: "terrain" },
  { from: "grid", to: "terrain" },
  { from: "visibility", to: "illumination", trace: true },
  { from: "visibility", to: "compare", trace: true },
  { from: "visibility", to: "overview", trace: true },
  { from: "globe", to: "overview" },
  { from: "pins", to: "overview" },
];

const NODE_BY_ID: ReadonlyMap<string, NodeSpec> = new Map(NODES.map((n) => [n.id, n]));
export const columnOf = (id: string): ColumnId => NODE_BY_ID.get(id)!.column;

/** The boxes on the gold path: every box the followed number passes through. */
export function traceNodes(edges: readonly EdgeSpec[] = EDGES): Set<string> {
  const ids = new Set<string>();
  for (const e of edges) if (e.trace) ids.add(e.from).add(e.to);
  return ids;
}

// ── the words in the boxes ─────────────────────────────────────────────────────────────

/** What the site catalogue says about itself (it is not in the dataset registry). */
export interface CatalogueFacts {
  siteCount: number;
  /** The PGDA product the tiles come from ("PGDA product 78"), when the sources name it. */
  product: string | null;
  resolutionM: number | null;
  /** Other references cited next to the product. */
  references: number;
}

/** The catalogue's facts, read from the site list's own evidence block. */
export function catalogueFacts(list: {
  sites: readonly unknown[];
  coordinate_evidence: { statement: string; sources?: ReadonlyArray<{ title: string }> };
}): CatalogueFacts {
  const titles = (list.coordinate_evidence.sources ?? []).map((s) => s.title);
  const product = titles.map((t) => /PGDA product \d+/.exec(t)?.[0]).find((t) => t !== undefined) ?? null;
  return {
    siteCount: list.sites.length,
    product,
    resolutionM: parseResolutionM(list.coordinate_evidence.statement),
    references: Math.max(0, titles.length - (product === null ? 0 : 1)),
  };
}

export interface LineageInput {
  sources: ReadonlyMap<string, SourceFacts>;
  catalogue: CatalogueFacts | null;
  follow: FollowNumber | null;
}

export interface BigNumber {
  value: string;
  unit?: string;
  label: string;
  /** Which loaded evidence block the tag opens. */
  source: "sun" | "earth";
}

export interface NodeView {
  id: string;
  column: ColumnId;
  row: number;
  span: number;
  title: string;
  lines: string[];
  /** The API path or file the box is served from. */
  api: string | null;
  big: BigNumber | null;
  /** A second figure under the big one. */
  second: { text: string; value: string; source: "earth" } | null;
  /** A closing note with a fixed tag, where no loaded response backs it. */
  note: { text: string; kind: Kind } | null;
  /** The steps that lead here: "LOLA regional height map (trace rays)". */
  from: string[];
  datasetId?: string;
  defaultKind?: Kind;
  evidenceKey?: EvidenceKey;
  trace: boolean;
}

const num = (n: number) => n.toLocaleString("en-US");
const pctText = (f: number) => `${(f * 100).toFixed(1)}${NBSP}%`;

interface Words {
  title: string;
  lines: string[];
  api?: string;
  big?: BigNumber;
  second?: NodeView["second"];
  note?: NodeView["note"];
}

function words(id: string, input: LineageInput): Words {
  const { follow, catalogue } = input;
  const pgdaRes = input.sources.get("pgda-lola-20mpp-80s")?.resolutionM ?? null;
  switch (id) {
    case "catalogue":
      return {
        title: "Site catalogue",
        lines: [
          [
            catalogue ? `${catalogue.siteCount} sites` : null,
            catalogue?.product ?? "PGDA site tiles",
            catalogue?.resolutionM ? `${catalogue.resolutionM}${NBSP}m tile centres` : "tile centres",
          ]
            .filter((x): x is string => x !== null)
            .join(" · "),
          catalogue && catalogue.references > 0 ? `plus ${catalogue.references} references` : "",
          "Cited with the sites. Not in the dataset registry.",
        ].filter(Boolean),
      };
    case "slope":
      return {
        title: "Slope and bumpiness",
        lines: ["Steepness around a site", `from a small window of the ${pgdaRes ? `${pgdaRes}${NBSP}m ` : ""}map`],
        api: "/v1/sites/{id}/terrain",
      };
    case "grid":
      return { title: "Terrain grid", lines: ["Height grid for the 3D scene", "display only"], api: "/v1/terrain/scene" };
    case "horizon":
      return {
        title: "Horizon mask",
        lines:
          follow && follow.azimuths !== null && follow.stepDeg !== null
            ? [
                `${num(follow.azimuths)} directions · every ${follow.stepDeg}°`,
                follow.rayKm !== null ? `rays out to ${follow.rayKm}${NBSP}km` : "",
              ].filter(Boolean)
            : ["The skyline in every compass direction"],
        api: "/v1/sites/{id}/timeline",
      };
    case "sunearth":
      return {
        title: "Sun and Earth directions",
        lines: [
          follow
            ? `${num(follow.directions)} ${follow.unit === "hours" ? "hourly " : ""}readings`
            : "Where the Sun and Earth are, hour by hour",
          "also lights the globe",
        ],
        api: "/v1/sites/{id}/timeline",
      };
    case "visibility":
      return {
        title: "Sun and Earth visibility",
        lines: ["Hourly share of each disc above the skyline"],
        api: "/v1/sites/{id}/timeline",
      };
    case "globe":
      return { title: "Globe colour map", lines: ["A web copy of the SVS picture", "picture only"], api: "/textures/moon/moon-color.jpg" };
    case "pins":
      return {
        title: "Site pins",
        lines: [catalogue ? `${catalogue.siteCount} tile centres` : "Tile centres", "not landing points"],
        api: "/v1/sites",
      };
    case "terrain":
      return { title: "Terrain", lines: ["3D scene and slope table"] };
    case "illumination": {
      const dark = follow ? durationParts(follow.longestDarkS) : null;
      return {
        title: "Illumination and Earth",
        lines: ["sky chart and windows"],
        big: follow && dark ? { value: dark.value, unit: dark.unit, label: `longest dark spell${follow.longestDarkCensored ? " (at least)" : ""}`, source: "sun" } : undefined,
        second: follow ? { text: "of the year Earth is in view", value: pctText(follow.earthShare), source: "earth" } : undefined,
      };
    }
    case "compare":
      return {
        title: "Compare",
        lines: ["one column for each site"],
        big: follow ? { value: (follow.share * 100).toFixed(1), unit: "%", label: "sunlit, this site's column", source: "sun" } : undefined,
        note: { text: "its fit score uses our own weights", kind: "assumption" },
      };
    case "overview":
      return {
        title: "Overview",
        lines: ["globe and timeline"],
        big: follow ? { value: (follow.share * 100).toFixed(1), unit: "%", label: "time with direct sunlight", source: "sun" } : undefined,
      };
    default:
      return { title: id, lines: [] };
  }
}

/** The boxes with their words, in the order of NODES. Source boxes named in the registry show the
 *  registry's own name; one the registry does not hold (or has not delivered yet) is left out. */
export function buildLineage(input: LineageInput): { nodes: NodeView[]; edges: EdgeSpec[] } {
  const present = (n: NodeSpec) =>
    n.datasetId !== undefined ? input.sources.has(n.datasetId) : n.id !== "catalogue" || input.catalogue !== null;
  const specs = NODES.filter(present);
  const ids = new Set(specs.map((n) => n.id));
  const edges = EDGES.filter((e) => ids.has(e.from) && ids.has(e.to));
  const traced = traceNodes(edges);
  const titleOf = (id: string): string => {
    const spec = NODE_BY_ID.get(id)!;
    return spec.datasetId ? (input.sources.get(spec.datasetId)?.name ?? id) : words(id, input).title;
  };
  const nodes = specs.map((n): NodeView => {
    const w = words(n.id, input);
    return {
      id: n.id,
      column: n.column,
      row: n.row,
      span: n.span,
      title: n.datasetId ? titleOf(n.id) : w.title,
      lines: w.lines,
      api: w.api ?? null,
      big: w.big ?? null,
      second: w.second ?? null,
      note: w.note ?? null,
      from: edges.filter((e) => e.to === n.id).map((e) => (e.verb ? `${titleOf(e.from)} (${e.verb})` : titleOf(e.from))),
      datasetId: n.datasetId,
      defaultKind: n.defaultKind,
      evidenceKey: n.evidenceKey,
      trace: traced.has(n.id),
    };
  });
  return { nodes, edges };
}

// ── the lines between the boxes ────────────────────────────────────────────────────────

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Point = [number, number];

export interface Route {
  key: string;
  from: string;
  to: string;
  points: Point[];
  trace: boolean;
  verb?: string;
  /** Where the step label sits: on the last horizontal run, just before the arrow. */
  pill: Point | null;
}

/** Room left clear beside a box before a line turns, and the closest two turns may be. */
const LANE_INSET = 10;
const LANE_STEP = 10;
/** The step label is Plex Mono 12 px (7.2 px a character) with 8 px either side. */
const PILL_CHAR = 7.2;
const PILL_PAD = 16;
/** Clear space kept between a step label and the arrow it points along. */
const ARROW_ROOM = 12;

const centreY = (r: Rect) => r.y + r.h / 2;
const edgeKey = (e: EdgeSpec) => `${e.from}>${e.to}`;

/** Centre of a step label on the run from `start` to `end`: near the start, so the arrowhead stays clear. */
function pillX(verb: string, start: number, end: number): number {
  const width = verb.length * PILL_CHAR + PILL_PAD;
  const room = end - start;
  return room >= width + 2 * ARROW_ROOM ? start + 8 + width / 2 : (start + end) / 2;
}

/**
 * Elbow lines from a box's right edge to the next box's left edge. Lines that leave or enter the
 * same box spread along its edge; a line between two boxes in the same row runs straight; a line
 * that has to change height turns in the gap just right of its source, in a lane of its own, so two
 * lines never share a stretch of vertical.
 */
export function routeEdges(
  edges: readonly EdgeSpec[],
  rects: Readonly<Record<string, Rect>>,
  columns: Readonly<Record<string, ColumnId>>,
): Route[] {
  const live = edges.filter((e) => rects[e.from] && rects[e.to]);
  const spread = (side: "from" | "to") => {
    const out = new Map<string, number>();
    const other = side === "from" ? "to" : "from";
    const byNode = new Map<string, EdgeSpec[]>();
    for (const e of live) byNode.set(e[side], [...(byNode.get(e[side]) ?? []), e]);
    for (const [id, list] of byNode) {
      const r = rects[id]!;
      list.sort((a, b) => centreY(rects[a[other]]!) - centreY(rects[b[other]]!));
      list.forEach((e, i) => out.set(edgeKey(e), r.y + (r.h * (i + 1)) / (list.length + 1)));
    }
    return out;
  };
  const exitY = spread("from");
  const entryY = spread("to");

  // A line alone at both ends, between boxes that share some height, runs straight.
  const outCount = new Map<string, number>();
  const inCount = new Map<string, number>();
  for (const e of live) {
    outCount.set(e.from, (outCount.get(e.from) ?? 0) + 1);
    inCount.set(e.to, (inCount.get(e.to) ?? 0) + 1);
  }
  for (const e of live) {
    const a = rects[e.from]!;
    const b = rects[e.to]!;
    const top = Math.max(a.y, b.y);
    const bottom = Math.min(a.y + a.h, b.y + b.h);
    if (outCount.get(e.from) === 1 && inCount.get(e.to) === 1 && bottom - top >= 12) {
      const y = (top + bottom) / 2;
      exitY.set(edgeKey(e), y);
      entryY.set(edgeKey(e), y);
    }
  }

  // Lanes: for each source column, one lane for each line that has to turn.
  const turning = live.filter((e) => Math.abs(exitY.get(edgeKey(e))! - entryY.get(edgeKey(e))!) >= 2);
  const laneOf = new Map<string, number>();
  for (const col of COLUMNS) {
    const group = turning
      .filter((e) => columns[e.from] === col)
      .sort((a, b) => exitY.get(edgeKey(a))! - exitY.get(edgeKey(b))! || entryY.get(edgeKey(a))! - entryY.get(edgeKey(b))!);
    if (group.length === 0) continue;
    const right = Math.max(...group.map((e) => rects[e.from]!.x + rects[e.from]!.w));
    const nextCol = COLUMNS[COLUMNS.indexOf(col) + 1];
    const nextLeft = Math.min(
      ...Object.entries(rects)
        .filter(([id]) => columns[id] === nextCol)
        .map(([, r]) => r.x),
      right + 2 * LANE_INSET + LANE_STEP * group.length,
    );
    const room = Math.max(0, nextLeft - right - 2 * LANE_INSET);
    const step = group.length > 1 ? Math.min(LANE_STEP, room / (group.length - 1)) : 0;
    group.forEach((e, i) => laneOf.set(edgeKey(e), right + LANE_INSET + i * step));
  }

  return live.map((e): Route => {
    const key = edgeKey(e);
    const a = rects[e.from]!;
    const b = rects[e.to]!;
    const x0 = a.x + a.w;
    const x1 = b.x;
    const y0 = exitY.get(key)!;
    const y1 = entryY.get(key)!;
    const lane = laneOf.get(key);
    const points: Point[] = lane === undefined ? [[x0, y0], [x1, y1]] : [[x0, y0], [lane, y0], [lane, y1], [x1, y1]];
    return { key, from: e.from, to: e.to, points, trace: e.trace === true, verb: e.verb, pill: e.verb ? [pillX(e.verb, lane ?? x0, x1), y1] : null };
  });
}

/** An SVG path through the points with each corner rounded to `radius` (or less on short runs). */
export function roundedPath(points: readonly Point[], radius = 7): string {
  const first = points[0];
  if (!first) return "";
  let d = `M${first[0]},${first[1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[i + 1]!;
    const l1 = Math.hypot(x1 - x0, y1 - y0);
    const l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    d += ` L${x1 - ((x1 - x0) / l1) * r},${y1 - ((y1 - y0) / l1) * r}`;
    d += ` Q${x1},${y1} ${x1 + ((x2 - x1) / l2) * r},${y1 + ((y2 - y1) / l2) * r}`;
  }
  const last = points[points.length - 1]!;
  return `${d} L${last[0]},${last[1]}`;
}
