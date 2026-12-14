import { describe, expect, it } from "vitest";

import { bandWords, median, metricRank, ordinal, place, rankBand, rankOf } from "./rank";

describe("rank", () => {
  it("ranks from the best end and lets ties share a rank", () => {
    const values = [0.9, 0.7, 0.7, 0.2];
    expect(rankOf(0.9, values, "high")).toBe(1);
    expect(rankOf(0.7, values, "high")).toBe(2);
    expect(rankOf(0.2, values, "high")).toBe(4);
    expect(rankOf(0.2, values, "low")).toBe(1);
    expect(rankOf(0.7, values, "low")).toBe(2);
  });

  it("says 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 27].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "27th",
    ]);
  });

  it("takes the median of an odd and an even count", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("turns a rank among 27 into the printed words", () => {
    const band = (r: number) => bandWords(rankBand(r, 27));
    expect(band(1)).toBe("the best");
    expect(band(3)).toBe("one of the top 3");
    expect(band(4)).toBe("in the top third");
    expect(band(9)).toBe("in the top third");
    expect(band(10)).toBe("in the middle third");
    expect(band(17)).toBe("in the middle third");
    expect(band(18)).toBe("in the middle third");
    expect(band(19)).toBe("in the bottom third");
    expect(band(20)).toBe("in the bottom third");
    expect(band(25)).toBe("one of the lowest 3");
    expect(band(27)).toBe("the lowest");
  });

  it("places Connecting ridge's real 2027 sunlit share (3rd of 27) and never ranks a lone site", () => {
    const others = Array.from({ length: 26 }, (_, i) => 0.05 + i * 0.026); // 0.05 … 0.70
    const all = [0.8825, 0.8, 0.7353, ...others.filter((v) => v < 0.73)];
    const p = place(0.7353, all, "high")!;
    expect(p.rank).toBe(3);
    expect(p.band).toBe("top3");
    expect(place(0.5, [0.5], "high")).toBeNull();
  });
});

describe("metricRank", () => {
  const sites = new Map<string, { slope: number | null }>([
    ["a", { slope: 2 }],
    ["b", { slope: 5 }],
    ["c", { slope: 9 }],
    ["d", { slope: null }],
  ]);

  it("waits until every expected site has answered", () => {
    expect(metricRank(sites, "slope", "b", "low", 5)).toBeNull();
    expect(metricRank(sites, "slope", "b", "low", 0)).toBeNull();
  });

  it("ranks among the sites that have a number and leaves the others out", () => {
    const r = metricRank(sites, "slope", "b", "low", 4)!;
    expect(r.items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(r.median).toBe(5);
    expect(r.own).toBe(5);
    expect(r.place).toEqual({ rank: 2, of: 3, band: "top3" });
    expect(metricRank(sites, "slope", "d", "low", 4)!.place).toBeNull();
  });
});
