import { describe, expect, it } from "vitest";

import type { SiteComparison } from "@/shared/api/client";
import { compareAnswer } from "@/shared/lib/answers";
import { NBSP } from "@/shared/lib/format";

import { formatCell } from "./cells";
import trio from "./fixtures/trio.json";
import { plainAnswer } from "./headline";
import { buildLadder, gapByNeed, gapSteps, signedPts, siteBlocks, waterfall } from "./ladder";

// A real response for the demo trio, 2027, default mission answers (fixtures/trio.json): the
// shape of SiteComparison that the Compare page reads, with evidence and limits left out.
const data = {
  ...trio,
  summary: { leaders: [], sites: [], verdict: "", method: "", recommendation: trio.recommendation },
} as unknown as SiteComparison;

const ladder = buildLadder(data)!;
const [first, second, third] = ladder.sites as [(typeof ladder.sites)[0], (typeof ladder.sites)[0], (typeof ladder.sites)[0]];

describe("the ladder", () => {
  it("lists the scored sites best first, with their points out of 100", () => {
    expect(ladder.sites.map((s) => [s.rank, s.name, Math.round(s.points * 10) / 10])).toEqual([
      [1, "Peak near Shackleton", 71.3],
      [2, "Connecting ridge", 58.2],
      [3, "Malapert massif", 50.4],
    ]);
    expect(ladder.skipped).toEqual([]);
  });

  it("splits the 100 points over the 8 scored measures, in three needs", () => {
    expect(ladder.measures).toHaveLength(8);
    expect(ladder.measures.reduce((sum, m) => sum + m.share, 0)).toBeCloseTo(1, 9);
    expect(ladder.needs.map((n) => n.need)).toEqual(["power", "comms", "landing"]);
    expect(ladder.measures.map((m) => m.label)).toEqual([
      "Sun disc visible",
      "Time in sunlight",
      "Longest dark spell",
      "Earth in view",
      "Longest Earth gap",
      "Slope at site",
      "Steep patches",
      "Ground roughness",
    ]);
  });

  it("rebuilds each site's score from the points of its measures", () => {
    for (const site of ladder.sites) {
      expect(site.blocks).not.toBeNull();
      const sum = site.blocks!.reduce((total, b) => total + b.earned, 0);
      expect(sum).toBeCloseTo(site.points, 2);
      for (const block of site.blocks!) {
        expect(block.fill).toBeGreaterThanOrEqual(0);
        expect(block.fill).toBeLessThanOrEqual(1);
        expect(block.earned).toBeLessThanOrEqual(block.share * 100 + 1e-9);
      }
    }
    // The need points are the service's own need scores times the need's share of the score.
    expect(first.needPoints.power).toBeCloseTo((83.5748920783729 / 3), 6);
    expect(third.needPoints.landing).toBeCloseTo(70.5499 / 3, 6);
    expect(first.needScore.comms).toBeCloseTo(61.23745467914636, 9);
  });

  it("withholds the split when a measure is missing or the points do not add up", () => {
    const scales = trio.recommendation.scales as Parameters<typeof siteBlocks>[0];
    const cells = trio.rows[0]!.cells;
    expect(siteBlocks(scales, { ...cells, slope_p95_deg: { value: null } }, 71.3)).toBeNull();
    expect(siteBlocks(scales, cells, 80)).toBeNull();
  });

  it("keeps a site with no score out of the ladder and says why", () => {
    const rec = {
      ...trio.recommendation,
      ranking: [
        ...trio.recommendation.ranking,
        { site_id: "x", name: "Far site", status: "excluded", reasons: ["Dark for 40 d, over the 30 d limit"] },
      ],
    };
    const withExcluded = buildLadder({ rows: data.rows, summary: { recommendation: rec } } as unknown as SiteComparison)!;
    expect(withExcluded.sites).toHaveLength(3);
    expect(withExcluded.skipped).toEqual([{ siteId: "x", name: "Far site", reason: "Dark for 40 d, over the 30 d limit" }]);
  });

  it("returns nothing when no site has a score", () => {
    const rec = { ...trio.recommendation, ranking: [{ site_id: "x", name: "Far site", status: "excluded" }] };
    expect(buildLadder({ rows: data.rows, summary: { recommendation: rec } } as unknown as SiteComparison)).toBeNull();
  });
});

describe("the gap to the runner-up", () => {
  const steps = gapSteps(first, second)!;

  it("has one step per measure and they add up to the lead", () => {
    expect(steps).toHaveLength(8);
    expect(steps.reduce((sum, s) => sum + s.delta, 0)).toBeCloseTo(first.points - second.points, 2);
    expect(first.points - second.points).toBeCloseTo(13.2, 1);
  });

  it("matches the per-measure points on the page (rounded to one decimal)", () => {
    expect(steps.map((s) => signedPts(s.delta))).toEqual(["+2.1", "+1.0", "+6.3", "+1.3", "+0.7", "+0.9", "+1.6", "−0.7"]);
  });

  it("adds up by need", () => {
    const byNeed = gapByNeed(first, second);
    expect(Object.values(byNeed).reduce((a, b) => a + b, 0)).toBeCloseTo(first.points - second.points, 6);
    expect(signedPts(byNeed.power)).toBe("+9.4");
    expect(signedPts(byNeed.comms)).toBe("+2.0");
    expect(signedPts(byNeed.landing)).toBe("+1.8");
  });

  it("is null when a split is missing", () => {
    expect(gapSteps({ ...first, blocks: null }, second)).toBeNull();
  });
});

describe("waterfall", () => {
  const steps = gapSteps(first, second)!;
  const w = waterfall(second.points, steps);

  it("climbs from the runner-up's score to the leader's, step by step", () => {
    expect(w.bars[0]!.from).toBeCloseTo(second.points, 9);
    for (let i = 1; i < w.bars.length; i += 1) expect(w.bars[i]!.from).toBeCloseTo(w.bars[i - 1]!.to, 9);
    expect(w.bars.at(-1)!.to).toBeCloseTo(first.points, 9);
  });

  it("zooms the axis on the gap, with tidy ticks that hold every step", () => {
    expect(w.lo).toBeGreaterThan(40);
    expect(w.lo).toBeLessThanOrEqual(Math.min(second.points, ...w.bars.map((b) => b.to)) - 1 + 1e-9);
    expect(w.hi).toBeGreaterThanOrEqual(first.points + 1 - 1e-9);
    expect(w.ticks[0]).toBe(w.lo);
    expect(w.ticks.at(-1)).toBe(w.hi);
    for (const bar of w.bars) {
      expect(bar.left).toBeGreaterThanOrEqual(0);
      expect(bar.left + bar.width).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("draws a falling step as a bar that ends where it started minus the loss", () => {
    const last = w.bars.at(-1)!; // roughness: the leader is behind here
    expect(last.delta).toBeLessThan(0);
    expect(last.to).toBeCloseTo(last.from + last.delta, 9);
    expect(last.left * (w.hi - w.lo) + w.lo).toBeCloseTo(last.to, 9);
  });

  it("puts the two scores on the track", () => {
    expect(w.startAt * (w.hi - w.lo) + w.lo).toBeCloseTo(second.points, 9);
    expect(w.endAt * (w.hi - w.lo) + w.lo).toBeCloseTo(first.points, 9);
  });
});

describe("signed points", () => {
  it("uses a real minus sign and shows a tiny step as 0.0", () => {
    expect(signedPts(9.44)).toBe("+9.4");
    expect(signedPts(-0.7)).toBe("−0.7");
    expect(signedPts(0.03)).toBe("0.0");
    expect(signedPts(-0.03)).toBe("0.0");
  });
});

describe("the plain answer", () => {
  const base = compareAnswer(data);
  const answer = plainAnswer(data, ladder, base);

  it("says who wins and what puts it ahead, with numbers from the cells", () => {
    expect(answer.headline).toBe(
      `Peak near Shackleton wins: it is in sunlight 88.3${NBSP}% of 2027 and has the shortest dark spell (5.7${NBSP}days).`,
    );
  });

  it("names the one cost, then keeps the score sentence", () => {
    expect(answer.detail).toBe(
      `Malapert massif has smoother ground (0.38${NBSP}m) but goes dark for up to 27.5${NBSP}days. ${base.detail}`,
    );
    expect(answer.detail).toContain("71.3");
  });

  it("names every evidence source the headline uses", () => {
    expect(answer.sources).toEqual(["mission", "sun"]);
  });

  it("falls back to the generic answer when there is nothing to split", () => {
    expect(plainAnswer(data, null, base)).toBe(base);
    expect(plainAnswer(data, { ...ladder, sites: [{ ...first, blocks: null }, second, third] }, base)).toBe(base);
    const tie = { ...data, summary: { ...data.summary, recommendation: { ...data.summary.recommendation, confidence: "tie" as const } } };
    expect(plainAnswer(tie, ladder, base)).toBe(base);
  });

  it("says 'only just ahead' for a narrow lead", () => {
    const narrow = { ...data, summary: { ...data.summary, recommendation: { ...data.summary.recommendation, confidence: "narrow" as const } } };
    expect(plainAnswer(narrow, ladder, base).headline).toContain("is only just ahead:");
  });
});

describe("cell text", () => {
  it("formats by unit and marks a lower bound", () => {
    expect(formatCell("sun_illuminated_fraction", { value: 0.8825, unit: "fraction" })).toBe(`88.3${NBSP}%`);
    expect(formatCell("sun_longest_hidden_s", { value: 493_200, unit: "s" })).toBe(`5.7${NBSP}d`);
    expect(formatCell("roughness_rms_m", { value: 0.5179, unit: "m" })).toBe(`0.518${NBSP}m`);
    expect(formatCell("sun_longest_visible_s", { value: 11_250_000, unit: "s", limitations: ["Longest run touches the window edge: a lower bound."] })).toBe(`≥${NBSP}130.2${NBSP}d`);
    expect(formatCell("slope_p95_deg", { value: null, unit: "deg" })).toBeNull();
  });
});
