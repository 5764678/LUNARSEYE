import meta from './fallback-meta.json'

export interface FallbackMeta {
  id: string
  title: string
  credit: string
  source_url: string
  license: string
  date_retrieved: string
  width: number
  height: number
  average_rgb: [number, number, number]
  lqip: string
  alt: string
  caption: string
  object_position: string
}

export const FALLBACK_META = meta as FallbackMeta

/** Bundled public-domain image shown whenever the live APOD is unavailable or not an image. */
export const FALLBACK_IMAGE_SRC = `${import.meta.env.BASE_URL}img/apod-fallback.jpg`

export interface ApodData {
  title: string
  date: string | null
  caption: string
  credit: string
  /** null = render the bundled fallback image */
  imageUrl: string | null
  pageUrl: string
  /** set when today's entry is a video, so the card can say so honestly */
  videoNote: string | null
}

export const FALLBACK_APOD: ApodData = {
  title: FALLBACK_META.title,
  date: null,
  caption: FALLBACK_META.caption,
  credit: FALLBACK_META.credit,
  imageUrl: null,
  pageUrl: FALLBACK_META.source_url,
  videoNote: null,
}

export interface NeoObject {
  name: string
  missDistanceLd: number
  missDistanceKm: number
  velocityKmS: number
  diameterMinM: number
  diameterMaxM: number
  hazardous: boolean
  approachUtc: string | null
  detailUrl: string | null
}

export interface NeoData {
  /** YYYY-MM-DD, UTC */
  date: string
  count: number
  closest: NeoObject | null
}

/** A real NeoWs record (feed for 13 Dec 2026, three objects), kept as the labelled "Reference" state. */
export const FALLBACK_NEO: NeoData = {
  date: '2026-12-13',
  count: 3,
  closest: {
    name: '(2013 JK14)',
    missDistanceLd: 140.6490400673,
    missDistanceKm: 54089451.96,
    velocityKmS: 10.602129494,
    diameterMinM: 24.4655496172,
    diameterMaxM: 54.706632051,
    hazardous: false,
    approachUtc: '2026-Dec-13 05:07',
    detailUrl: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3638286',
  },
}

export interface IssData {
  lat: number
  lon: number
  altitudeKm: number
  velocityKmS: number
  /** true when altitude/velocity are the nominal constants rather than a live reading */
  nominal: boolean
  timestamp: number
}
