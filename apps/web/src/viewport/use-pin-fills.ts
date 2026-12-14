"use client";

import { useMemo } from "react";

import { normalise, parseHex, rampColour, shareRange, type Rgb } from "@/shared/lib/globe/polar";
import { cssColor } from "@/shared/ui/tokens";

/** The nine `--ramp-sun-*` stops, read once from the tokens. */
function useSunRamp(): Rgb[] {
  return useMemo(
    () => Array.from({ length: 9 }, (_, i) => parseHex(cssColor(`--ramp-sun-${i}` as const)) ?? ([0, 0, 0] as const)),
    [],
  );
}

/**
 * Pin colour per site id: the sunlit share spread over the range the sites have, on the sun
 * ramp (dark = rarely lit, gold = lit most of the year). A site without a share has no entry, so
 * the pin stays neutral; nothing is guessed.
 */
export function usePinFills(
  sites: ReadonlyArray<{ id: string }>,
  sunlit: ReadonlyMap<string, number | null>,
): Map<string, string> {
  const ramp = useSunRamp();
  return useMemo(() => {
    const range = shareRange(sites.map((s) => sunlit.get(s.id)));
    const out = new Map<string, string>();
    if (!range) return out;
    for (const s of sites) {
      const v = sunlit.get(s.id);
      if (typeof v === "number") out.set(s.id, rampColour(ramp, normalise(v, range.min, range.max)));
    }
    return out;
  }, [sites, sunlit, ramp]);
}
