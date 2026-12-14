import type { SiteComparison } from "@/shared/api/client";
import { deg, duration, pct, quantity } from "@/shared/lib/format";

export type Cell = SiteComparison["rows"][number]["cells"][string];

/** A comparison cell as text ("88.3 %", "5.7 d", "≥ 154.5 d"), or null when it was not computed. */
export function formatCell(key: string, cell: Pick<Cell, "value" | "unit" | "limitations">): string | null {
  const value = cell.value;
  if (value === null || value === undefined) return null;
  const censored = (cell.limitations ?? []).some((l) => l.startsWith("Longest run touches the window edge"));
  switch (cell.unit) {
    case "fraction":
      return pct(value);
    case "s":
      return duration(value, censored);
    case "deg":
      return key.startsWith("horizon") ? deg(value, 2) : `${value.toFixed(2)}°`;
    case "m":
      return quantity(value, key === "roughness_rms_m" ? 3 : 0, "m");
    default:
      return String(Math.round(value));
  }
}
