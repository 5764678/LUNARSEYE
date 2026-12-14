import raw from './facts.json'

export interface Source {
  label: string
  url: string
  retrieved: string
}

export interface StageFact {
  id: 1 | 2 | 3
  title: string
  fact_big: string
  fact_big_label: string
  body: string
  sources: Source[]
}

export interface InstrumentFact {
  name: string
  short: string
  /** one plain-language line: what the instrument does */
  does: string
  status: 'active' | 'standby' | 'limited' | 'retired'
  status_label: string
  as_of: string
  source: Source
}

export interface Facts {
  generated: string
  iss: {
    nominal_altitude_km: number
    nominal_velocity_km_s: number
    inclination_deg: number
    period_min: number
    orbits_per_day: number
    note: string
    sources: Source[]
  }
  perseverance: {
    landing_utc: string
    landing_site: string
    lat_deg: number
    lon_deg_e: number
    sol_length_s: number
    sol0_start_utc: string
    sol_convention_note: string
    temperature_reference: { mean_c: number; low_c: number; high_c: number; label: string; source: Source }
    instruments: InstrumentFact[]
    sources: Source[]
  }
  jwst: {
    launch_utc: string
    l2_arrival_utc: string
    distance_from_earth_km: number
    orbit_period_days: number
    mirror_m: number
    operating_temp_k: number
    instruments: string[]
    note: string
    sources: Source[]
  }
  stages: StageFact[]
  glossary: { term: string; plain: string }[]
}

export const FACTS = raw as Facts

/** Spelled-out names shown as the popover heading. */
const EXPANSIONS: Record<string, string> = {
  LD: 'Lunar distance',
  L2: 'Sun–Earth Lagrange point 2',
  Sol: 'Martian solar day',
  NEO: 'Near-Earth object',
  NEOs: 'Near-Earth objects',
  UTC: 'Coordinated Universal Time',
  DSN: 'Deep Space Network',
  PHA: 'Potentially hazardous asteroid',
  APOD: 'Astronomy Picture of the Day',
  NeoWs: 'Near Earth Object Web Service',
  LEO: 'Low Earth orbit',
  AU: 'Astronomical unit',
  Telemetry: 'Measurements sent home',
  Inclination: 'Orbital inclination',
}

/** Plain-language fallbacks used only when facts.json has no entry for a term. */
const PLAIN: Record<string, string> = {
  LD: 'The average Earth–Moon distance, about 384,400 km. Asteroid passes are measured in these.',
  L2: 'A point about 1.5 million km from Earth, directly away from the Sun, where gravity lets a spacecraft hold station.',
  Sol: 'One solar day on Mars: 24 hours 39 minutes 35 seconds.',
  NEO: 'An asteroid or comet whose orbit brings it within about 1.3 AU of the Sun, so it can pass close to Earth.',
  UTC: 'The world’s reference clock. Space missions schedule everything in it.',
  DSN: 'NASA’s worldwide network of giant radio antennas in California, Spain and Australia.',
  PHA: 'A technical NASA class for asteroids larger than about 140 m that can pass within 7.5 million km of Earth. It describes an orbit, not a forecast.',
  APOD: 'NASA’s Astronomy Picture of the Day, a new image or video with a short explanation each day.',
  NeoWs: 'NASA’s web service listing near-Earth objects by approach date.',
  LEO: 'Low Earth orbit: roughly 160 to 2,000 km above the surface.',
  Telemetry: 'Measurements a spacecraft radios home.',
  Inclination: 'The tilt of an orbit against Earth’s equator.',
}

export interface GlossaryEntry {
  term: string
  heading: string
  plain: string
}

export function glossaryEntry(term: string): GlossaryEntry {
  const key = term.toLowerCase()
  const hit = FACTS.glossary.find((g) => g.term.toLowerCase() === key)
  const canonical = Object.keys(EXPANSIONS).find((k) => k.toLowerCase() === key) ?? term
  return {
    term: canonical,
    heading: EXPANSIONS[canonical] ?? canonical,
    plain: hit?.plain ?? PLAIN[canonical] ?? '',
  }
}

