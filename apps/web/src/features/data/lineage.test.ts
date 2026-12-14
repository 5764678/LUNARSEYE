import { describe, expect, it } from "vitest";

import { NBSP as NB } from "@/shared/lib/format";

import registry from "./fixtures/datasets.json";
import siteList from "./fixtures/sites.json";
import timeline from "./fixtures/timeline-connecting-ridge-year.json";
import {
  buildLineage,
  catalogueFacts,
  columnOf,
  COLUMNS,
  EDGES,
  NODES,
  roundedPath,
  routeEdges,
  traceNodes,
  type Rect,
} from "./lineage";
import { followNumber, sourceFacts, type DatasetRecord, type FollowInput } from "./provenance";

const sources = new Map(
  (registry.datasets as unknown as DatasetRecord[]).map(sourceFacts).map((f) => [f.id, f] as const),
);
const follow = followNumber(timeline as unknown as FollowInput);
const catalogue = catalogueFacts(siteList);
const byId = (nodes: ReturnType<typeof buildLineage>["nodes"], id: string) => nodes.find((n) => n.id === id)!;

describe("the graph", () => {
  const ids = new Set(NODES.map((n) => n.id));

  it("has unique boxes and no line to a box that does not exist", () => {
    expect(ids.size).toBe(NODES.length);
    for (const e of EDGES) {
      expect(ids.has(e.from), e.from).toBe(true);
      expect(ids.has(e.to), e.to).toBe(true);
    }
  });

  it("only runs left to right", () => {
    for (const e of EDGES) {
      expect(COLUMNS.indexOf(columnOf(e.to)), `${e.from} > ${e.to}`).toBeGreaterThan(COLUMNS.indexOf(columnOf(e.from)));
    }
  });

  it("leaves no box dangling: every source feeds something, every other box is fed", () => {
    for (const n of NODES) {
      if (n.column === "source") expect(EDGES.some((e) => e.from === n.id), n.id).toBe(true);
      else expect(EDGES.some((e) => e.to === n.id), n.id).toBe(true);
    }
  });

  it("shows every dataset in the real registry", () => {
    const placed = new Set(NODES.map((n) => n.datasetId).filter(Boolean));
    for (const d of registry.datasets) expect(placed.has(d.id), d.id).toBe(true);
  });

  it("gives every box a grid cell of its own", () => {
    const cells = new Set<string>();
    for (const n of NODES)
      for (let r = n.row; r < n.row + n.span; r++) {
        const cell = `${n.column}:${r}`;
        expect(cells.has(cell), cell).toBe(false);
        cells.add(cell);
      }
  });

  it("traces the sunlit share from both of its inputs to the three pages that show it", () => {
    const traced = EDGES.filter((e) => e.trace);
    const reach = new Set(["ldem", "naif"]);
    for (let i = 0; i < traced.length; i++) for (const e of traced) if (reach.has(e.from)) reach.add(e.to);
    for (const page of ["illumination", "compare", "overview"]) expect(reach.has(page), page).toBe(true);
    expect(reach.has("terrain")).toBe(false); // slope does not come from the Sun
    expect(traceNodes().has("horizon")).toBe(true);
    expect(traceNodes().has("sunearth")).toBe(true);
  });
});

describe("the words in the boxes (real responses)", () => {
  const { nodes, edges } = buildLineage({ sources, catalogue, follow });

  it("reads the horizon mask and the Sun directions from the timeline", () => {
    expect(byId(nodes, "horizon").lines).toEqual(["1,440 directions · every 0.25°", `rays out to 200${NB}km`]);
    expect(byId(nodes, "sunearth").lines[0]).toBe("8,761 hourly readings");
  });

  it("puts the followed number on the three pages with the same value", () => {
    for (const id of ["compare", "overview"]) {
      expect(byId(nodes, id).big, id).toMatchObject({ value: "73.5", unit: "%", source: "sun" });
    }
    expect(byId(nodes, "illumination").big).toMatchObject({ value: "19.7", unit: "days", label: "longest dark spell", source: "sun" });
    expect(byId(nodes, "illumination").second).toMatchObject({ value: `54.2${" "}%`, source: "earth" });
  });

  it("uses the registry's names and says what each step is made from", () => {
    expect(byId(nodes, "ldem").title).toBe("LOLA regional height map");
    expect(byId(nodes, "horizon").from).toEqual(["LOLA regional height map (trace rays)"]);
    expect(byId(nodes, "visibility").from).toEqual(["Horizon mask", "Sun and Earth directions"]);
    expect(byId(nodes, "slope").lines[1]).toBe(`from a small window of the 20${" "}m map`);
  });

  it("describes the catalogue from the site list's own evidence, and says it is not in the registry", () => {
    expect(catalogue).toEqual({ siteCount: 27, product: "PGDA product 78", resolutionM: 5, references: 3 });
    expect(byId(nodes, "catalogue").lines).toEqual([
      `27 sites · PGDA product 78 · 5${" "}m tile centres`,
      "plus 3 references",
      "Cited with the sites. Not in the dataset registry.",
    ]);
    expect(byId(nodes, "pins").lines[0]).toBe("27 tile centres");
  });

  it("marks the boxes on the gold path", () => {
    expect(nodes.filter((n) => n.trace).map((n) => n.id).sort()).toEqual(
      ["compare", "horizon", "illumination", "ldem", "naif", "overview", "sunearth", "visibility"].sort(),
    );
    expect(edges.filter((e) => e.trace)).toHaveLength(7);
  });

  it("leaves a count out while its response has not arrived, and never makes one up", () => {
    const early = buildLineage({ sources, catalogue: null, follow: null });
    expect(byId(early.nodes, "horizon").lines).toEqual(["The skyline in every compass direction"]);
    expect(byId(early.nodes, "overview").big).toBeNull();
    expect(byId(early.nodes, "illumination").second).toBeNull();
    expect(early.nodes.some((n) => n.id === "catalogue")).toBe(false);
    expect(early.edges.some((e) => e.from === "catalogue")).toBe(false);
    expect(byId(early.nodes, "pins").lines[0]).toBe("Tile centres");
  });

  it("drops a source the registry does not hold, with its lines", () => {
    const without = new Map(sources);
    without.delete("pgda-lola-20mpp-80s");
    const view = buildLineage({ sources: without, catalogue, follow });
    expect(view.nodes.some((n) => n.id === "pgda")).toBe(false);
    expect(view.edges.some((e) => e.from === "pgda")).toBe(false);
    expect(byId(view.nodes, "slope").from).toEqual([]);
  });
});

// A layout like the page's at 1,376 px: four columns, six rows, a source card taller than a product.
const col = { source: 0, product: 527, combine: 830, view: 1096 } as const;
const wide = { source: 395, product: 247, combine: 210, view: 247 } as const;
const rows = [0, 150, 300, 450, 600, 750];
function rect(id: string): Rect {
  const n = NODES.find((x) => x.id === id)!;
  const top = rows[n.row - 1]!;
  const span = rows[n.row - 1 + n.span]! ?? top + 150;
  const bottom = n.span === 1 ? top + 140 : span - 10;
  const h = n.column === "source" ? bottom - top : Math.min(bottom - top, 96);
  const y = top + (bottom - top - h) / 2;
  return { x: col[n.column], y, w: wide[n.column], h };
}
const rects = Object.fromEntries(NODES.map((n) => [n.id, rect(n.id)]));
const columns = Object.fromEntries(NODES.map((n) => [n.id, n.column]));

describe("the lines between the boxes", () => {
  const routes = routeEdges(EDGES, rects, columns);

  it("routes every line from its source's right edge to its target's left edge", () => {
    expect(routes).toHaveLength(EDGES.length);
    for (const r of routes) {
      const a = rects[r.from]!;
      const b = rects[r.to]!;
      expect(r.points[0]![0], r.key).toBe(a.x + a.w);
      expect(r.points[r.points.length - 1]![0], r.key).toBe(b.x);
      expect(r.points[0]![1]).toBeGreaterThanOrEqual(a.y);
      expect(r.points[0]![1]).toBeLessThanOrEqual(a.y + a.h);
      const end = r.points[r.points.length - 1]![1];
      expect(end).toBeGreaterThanOrEqual(b.y);
      expect(end).toBeLessThanOrEqual(b.y + b.h);
    }
  });

  it("uses only horizontal and vertical runs", () => {
    for (const r of routes)
      r.points.slice(1).forEach((p, i) => {
        const q = r.points[i]!;
        expect(p[0] === q[0] || p[1] === q[1], r.key).toBe(true);
      });
  });

  it("runs a line straight between two boxes in the same row", () => {
    const straight = routes.find((r) => r.key === "pgda>slope")!;
    expect(straight.points).toHaveLength(2);
    expect(straight.points[0]![1]).toBe(straight.points[1]![1]);
  });

  it("never lets two lines share a stretch of vertical", () => {
    const verticals = routes.flatMap((r) =>
      r.points.slice(1).flatMap((p, i) => {
        const q = r.points[i]!;
        return p[0] === q[0] && p[1] !== q[1] ? [{ key: r.key, x: p[0], lo: Math.min(p[1], q[1]), hi: Math.max(p[1], q[1]) }] : [];
      }),
    );
    for (const a of verticals)
      for (const b of verticals) {
        if (a.key >= b.key || Math.abs(a.x - b.x) > 1) continue;
        expect(a.hi <= b.lo || b.hi <= a.lo, `${a.key} and ${b.key} overlap at x=${a.x}`).toBe(true);
      }
  });

  it("turns each line inside the gap beside its source, not inside a box", () => {
    for (const r of routes) {
      if (r.points.length === 2) continue;
      const lane = r.points[1]![0];
      const a = rects[r.from]!;
      expect(lane, r.key).toBeGreaterThan(a.x + a.w);
      const nextCol = COLUMNS[COLUMNS.indexOf(columns[r.from]!) + 1]!;
      expect(lane, r.key).toBeLessThan(col[nextCol]);
    }
  });

  it("spreads the lines that enter one box along its edge", () => {
    const into = routes.filter((r) => r.to === "overview").map((r) => r.points[r.points.length - 1]![1]);
    expect(new Set(into).size).toBe(3);
    const o = rects.overview!;
    for (const y of into) {
      expect(y).toBeGreaterThan(o.y);
      expect(y).toBeLessThan(o.y + o.h);
    }
  });

  it("puts a step label only on lines that name a step, near the arrow", () => {
    for (const r of routes) {
      if (!r.verb) expect(r.pill, r.key).toBeNull();
      else {
        expect(r.pill![0], r.key).toBeGreaterThan(r.points[0]![0]);
        expect(r.pill![0], r.key).toBeLessThan(r.points[r.points.length - 1]![0]);
        expect(r.pill![1], r.key).toBe(r.points[r.points.length - 1]![1]);
      }
    }
  });

  it("leaves room between a step label and the arrowhead", () => {
    for (const r of routes) {
      if (!r.pill || !r.verb) continue;
      const end = r.points[r.points.length - 1]![0];
      const half = (r.verb.length * 7.2 + 16) / 2;
      expect(r.pill[0] + half, r.key).toBeLessThanOrEqual(end - 12);
      const start = r.points.length === 2 ? r.points[0]![0] : r.points[1]![0];
      expect(r.pill[0] - half, r.key).toBeGreaterThanOrEqual(start);
    }
  });

  it("skips a line whose box was not measured", () => {
    const partial = { ...rects };
    delete partial.overview;
    expect(routeEdges(EDGES, partial, columns).some((r) => r.to === "overview")).toBe(false);
  });
});

describe("rounded paths", () => {
  it("rounds each corner and keeps both ends", () => {
    const d = roundedPath([[0, 0], [20, 0], [20, 40], [50, 40]], 6);
    expect(d.startsWith("M0,0")).toBe(true);
    expect(d.endsWith("L50,40")).toBe(true);
    expect(d.match(/Q/g)).toHaveLength(2);
  });

  it("is a plain line for two points and empty for none", () => {
    expect(roundedPath([[0, 0], [10, 0]])).toBe("M0,0 L10,0");
    expect(roundedPath([])).toBe("");
  });

  it("shrinks the corner on a short run instead of overshooting it", () => {
    const d = roundedPath([[0, 0], [4, 0], [4, 40]], 7);
    expect(d).toContain("L2,0"); // half of the 4 px run
  });
});
