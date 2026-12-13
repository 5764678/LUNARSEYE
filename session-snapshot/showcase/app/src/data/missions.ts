import { FACTS } from './facts'
import { fmtIsoDate, fmtNum } from '../lib/format'

export type MissionId = 'iss' | 'perseverance' | 'jwst'

export interface MissionSpec {
  label: string
  value: string
  unit?: string
  /** glossary key rendered as a tap-able explanation */
  term?: string
}

export interface Mission {
  id: MissionId
  tab: string
  regime: string
  name: string
  tagline: string
  specs: MissionSpec[]
}

function solLength(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.round(seconds % 60)
  return `${h} h ${m} m ${s} s`
}

const { iss, perseverance, jwst } = FACTS

export const MISSIONS: readonly Mission[] = [
  {
    id: 'iss',
    tab: 'ISS',
    regime: 'Low Earth Orbit',
    name: 'International Space Station',
    tagline: 'A crewed laboratory that circles Earth about every 93 minutes.',
    specs: [
      { label: 'Altitude', value: fmtNum(iss.nominal_altitude_km), unit: 'km' },
      { label: 'Velocity', value: fmtNum(iss.nominal_velocity_km_s, 2), unit: 'km/s' },
      { label: 'Inclination', value: fmtNum(iss.inclination_deg, 2), unit: '°' },
      { label: 'Orbit period', value: fmtNum(iss.period_min, 1), unit: 'min' },
    ],
  },
  {
    id: 'perseverance',
    tab: 'Perseverance',
    regime: 'Mars',
    name: 'Perseverance rover',
    tagline: 'Exploring Jezero Crater, an ancient river delta, since February 2021.',
    specs: [
      { label: 'Landed', value: fmtIsoDate(perseverance.landing_utc.slice(0, 10)) },
      { label: 'Site', value: perseverance.landing_site },
      { label: 'Sol length', value: solLength(perseverance.sol_length_s), term: 'Sol' },
      {
        label: 'Position',
        value: `${fmtNum(perseverance.lat_deg, 2)}° N, ${fmtNum(perseverance.lon_deg_e, 2)}° E`,
      },
    ],
  },
  {
    id: 'jwst',
    tab: 'James Webb',
    regime: 'Sun–Earth L2',
    name: 'James Webb Space Telescope',
    tagline: 'An infrared observatory held in a halo orbit around a Lagrange point.',
    specs: [
      { label: 'Distance from Earth', value: `${fmtNum(jwst.distance_from_earth_km / 1e6, 1)} million`, unit: 'km', term: 'L2' },
      { label: 'Halo orbit', value: `~${fmtNum(jwst.orbit_period_days)}`, unit: 'days' },
      { label: 'Primary mirror', value: fmtNum(jwst.mirror_m, 1), unit: 'm' },
      { label: 'Operating temp', value: `<${fmtNum(jwst.operating_temp_k + 10)}`, unit: 'K' },
    ],
  },
]

export function missionIndex(id: MissionId): number {
  return MISSIONS.findIndex((m) => m.id === id)
}
