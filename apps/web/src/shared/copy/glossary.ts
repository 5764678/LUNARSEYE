/**
 * The visible glossary ("Terms" on every page). Plain words first, about grade 7. Each
 * entry uses the label the page really shows, so a visitor can match the two. A definition
 * that only lives in a hover title does not count: touch screens never show it.
 */
export type GlossaryGroup = "Sun, Earth and sky" | "Time" | "Terrain" | "Compare" | "Data and sources";

export interface GlossaryEntry {
  id: string;
  /** The word as the page shows it, with other labels for the same thing in brackets. */
  term: string;
  group: GlossaryGroup;
  definition: string;
}

export const GLOSSARY_GROUPS: readonly GlossaryGroup[] = [
  "Sun, Earth and sky",
  "Time",
  "Terrain",
  "Compare",
  "Data and sources",
];

export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: "terrain-flat",
    term: "Terrain and Flat",
    group: "Sun, Earth and sky",
    definition:
      "Terrain is the real skyline of hills and crater rims. Flat is a pretend smooth Moon with the horizon at 0° all round. They differ because the real skyline can sit above or below the flat line, so terrain can give more or less sunlight.",
  },
  {
    id: "skyline",
    term: "Skyline (terrain horizon, No hills)",
    group: "Sun, Earth and sky",
    definition:
      "The outline of hills and crater rims seen from the site: how high it rises above level ground, or drops below it, in each compass direction.",
  },
  {
    id: "sunlit-time",
    term: "Sunlit time (Time with direct sunlight, Sun: illuminated)",
    group: "Sun, Earth and sky",
    definition: "The share of the period when any part of the Sun is above the skyline, counted hour by hour.",
  },
  {
    id: "sun-disc",
    term: "Sun disc (visible Sun disc)",
    group: "Sun, Earth and sky",
    definition:
      "The Sun's round face. The visible disc is the part of it above the skyline: 0 % when hidden, 100 % when the whole face shows.",
  },
  {
    id: "dark-spell",
    term: "Dark spell (Longest darkness)",
    group: "Sun, Earth and sky",
    definition:
      "A stretch when the whole Sun is below the skyline. Longer dark spells mean a bigger battery for a lander that runs on sunlight.",
  },
  {
    id: "sunny-stretch",
    term: "Sunny stretch (Longest sunlit run, Sunlit window)",
    group: "Sun, Earth and sky",
    definition: "An unbroken stretch with any part of the Sun above the skyline.",
  },
  {
    id: "earth-in-view",
    term: "Earth in view (Earth line of sight)",
    group: "Sun, Earth and sky",
    definition:
      "The share of the period when Earth is above the skyline, so a straight line to it is clear. Only geometry is checked, not radio strength.",
  },
  {
    id: "earth-outage",
    term: "Earth outage and Earth pass",
    group: "Sun, Earth and sky",
    definition:
      "An outage is a stretch when Earth is out of view, hidden by terrain or below the Moon's own horizon. A pass is the opposite: a stretch when Earth is in view.",
  },
  {
    id: "window",
    term: "Window",
    group: "Sun, Earth and sky",
    definition: "One unbroken stretch when the Sun or Earth is visible, listed with its start, end and length.",
  },
  {
    id: "azimuth",
    term: "Azimuth (compass direction)",
    group: "Sun, Earth and sky",
    definition: "Direction around the horizon, counted clockwise from north: 0° is north, 90° east, 180° south, 270° west.",
  },
  {
    id: "elevation",
    term: "Elevation (height in the sky)",
    group: "Sun, Earth and sky",
    definition: "How high something sits in the sky as an angle: 0° on the flat horizon, 90° straight overhead.",
  },
  {
    id: "sub-solar",
    term: "Sub-solar point",
    group: "Sun, Earth and sky",
    definition: "The spot on the Moon where the Sun is straight overhead right now.",
  },
  {
    id: "utc",
    term: "UTC",
    group: "Time",
    definition: "Coordinated Universal Time, the world's standard clock. Every time here is UTC, never your local time.",
  },
  {
    id: "period",
    term: "Period (Year 2027, 90 days, 30 days)",
    group: "Time",
    definition: "The time span every share and stretch is counted over. The buttons next to Play change it.",
  },
  {
    id: "hourly",
    term: "Hourly reading (sample)",
    group: "Time",
    definition: "Sun and Earth positions are worked out once an hour, so start and end times are good to about an hour.",
  },
  {
    id: "at-least",
    term: "≥ at least, ≤ at most",
    group: "Time",
    definition:
      "A stretch that was still going when the period began or ended is cut off, so it may be longer: shown as ≥ (at least). A ≤ (at most) marks a share that may really be lower, because some skyline rays left the map.",
  },
  {
    id: "truncated",
    term: "Truncated azimuths",
    group: "Time",
    definition:
      "Directions where the search for the skyline ran off the edge of the terrain map. The skyline there is a lower bound.",
  },
  {
    id: "dem",
    term: "DEM",
    group: "Terrain",
    definition: "Digital elevation model: a grid of ground heights, one number per cell, describing the Moon's surface.",
  },
  {
    id: "slope",
    term: "Slope (steepness)",
    group: "Terrain",
    definition: "Ground tilt in degrees over a set distance, the baseline. 0° is level.",
  },
  {
    id: "baseline",
    term: "Baseline",
    group: "Terrain",
    definition: "The distance over which slope or roughness is measured.",
  },
  {
    id: "footprint",
    term: "Footprint (landing area)",
    group: "Terrain",
    definition: "The circle around the site over which slope and roughness are summarised. Its radius is set on the Terrain page.",
  },
  {
    id: "p95",
    term: "95th percentile",
    group: "Terrain",
    definition: "95 % of the ground in the footprint is flatter than this value, so it shows a near-worst tilt without one odd cell.",
  },
  {
    id: "roughness",
    term: "Roughness (bumpiness, RMS)",
    group: "Terrain",
    definition: "How far the ground bumps above and below a flat plane fitted to it, in metres.",
  },
  {
    id: "height",
    term: "Height above the sphere",
    group: "Terrain",
    definition:
      "Ground height above a perfectly round Moon with a radius of 1737.4 km. A sharper or coarser map can give a slightly different height for the same spot.",
  },
  {
    id: "relief",
    term: "Relief ×",
    group: "Terrain",
    definition: "Stretches heights in the 3D scene so features are easier to see. 1× is true scale.",
  },
  {
    id: "mission-fit",
    term: "Mission fit",
    group: "Compare",
    definition:
      "A 0 to 100 score of how well a site meets your answers. The weights and scales are our assumptions, so use it as a guide.",
  },
  {
    id: "hard-limit",
    term: "Hard limit",
    group: "Compare",
    definition: "A limit a site must meet. A site that breaks one is left out of the ranking and listed with the reason.",
  },
  {
    id: "best-worst",
    term: "Best or tied, and worst (the triangles)",
    group: "Compare",
    definition: "A rank among the sites you compare, not a pass or a fail.",
  },
  {
    id: "dominance",
    term: "Trade-off and dominance",
    group: "Compare",
    definition:
      "One site dominates another when it is at least as good on every measure and better on one. Most pairs trade off: each wins somewhere.",
  },
  {
    id: "demo",
    term: "demo",
    group: "Compare",
    definition: "One of the three example sites that the Compare button starts with.",
  },
  {
    id: "lola",
    term: "LOLA",
    group: "Data and sources",
    definition: "Lunar Orbiter Laser Altimeter, a NASA instrument that measured Moon heights with laser pulses.",
  },
  {
    id: "spice",
    term: "SPICE",
    group: "Data and sources",
    definition: "NASA's toolkit that works out where the Sun, Earth and Moon are, and how the Moon is turned, at any moment.",
  },
  {
    id: "pgda",
    term: "PGDA",
    group: "Data and sources",
    definition:
      "Planetary Geodesy Data Archive, NASA Goddard's library of lunar maps. The site list comes from it: the sites are map-tile centres, not chosen landing spots.",
  },
  {
    id: "sha256",
    term: "SHA-256",
    group: "Data and sources",
    definition: "A file's fingerprint. If the file changes, the fingerprint changes, so we can check it is the file we expect.",
  },
  {
    id: "remote",
    term: "Read from the source",
    group: "Data and sources",
    definition: "Fetched in small pieces over the internet when needed. There is no stored copy, so there is no fingerprint to check.",
  },
];

export type TagKind = "observation" | "derived_product" | "model" | "calculation" | "assumption" | "placeholder";

/** The provenance legend: what each evidence tag beside a number means. */
export const TAG_LEGEND: ReadonlyArray<{ kind: TagKind | "none"; tag: string; meaning: string }> = [
  { kind: "observation", tag: "OBS", meaning: "A direct measurement by an instrument. Rare here: most numbers are worked out from measurements." },
  { kind: "derived_product", tag: "DERIVED", meaning: "A data product that others made from measurements, such as a NASA height map." },
  { kind: "model", tag: "MODEL", meaning: "The output of a physical model, such as NASA's Sun and Moon positions." },
  { kind: "calculation", tag: "CALC", meaning: "Worked out by LUNARSEYE from data and a model, for example the sunlit share." },
  { kind: "assumption", tag: "ASSUMED", meaning: "Our choice, not a measurement, for example a score weight. Change it and the answer changes." },
  { kind: "placeholder", tag: "PLACEHOLDER", meaning: "A stand-in picture or value, not real data. Do not decide from it." },
  { kind: "none", tag: "N/C", meaning: "Not computed: there is no value to show." },
];
