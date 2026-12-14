import { useEffect, useRef, useState } from 'react'
import { FALLBACK_APOD, FALLBACK_NEO, type ApodData, type IssData, type NeoData, type NeoObject } from '../data/fallback'
import { FACTS } from '../data/facts'
import { readCache, readFailure, writeCache, writeFailure } from '../lib/cache'
import { fetchJson } from '../lib/fetchJson'
import { todayUtc } from '../lib/format'
import { modelIssGroundTrack } from '../lib/orbit'
import { decodeImage, safeHttpsUrl } from '../lib/url'
import type { FetchResult, NasaData } from './nasaContext'

/** Set VITE_NASA_API_KEY at build time for a personal key; the shared DEMO_KEY (about 30 requests an hour per IP) is the default. */
const API_KEY: string = import.meta.env.VITE_NASA_API_KEY || 'DEMO_KEY'
const APOD_URL = `https://api.nasa.gov/planetary/apod?api_key=${API_KEY}&thumbs=true`
const neoUrl = (day: string): string =>
  `https://api.nasa.gov/neo/rest/v1/feed?start_date=${day}&end_date=${day}&api_key=${API_KEY}`
const ISS_HTTPS = 'https://api.wheretheiss.at/v1/satellites/25544'
const ISS_HTTP = 'http://api.open-notify.org/iss-now.json'

const TTL_APOD = 6 * 3600 * 1000 // APOD changes once a day
const TTL_NEO = 3600 * 1000
const TTL_FAILURE = 2 * 60 * 1000 // a rate-limited key is left alone for two minutes
const REFRESH_NEO_MS = 6 * 3600 * 1000 // a tab left open re-reads the NeoWs feed after this, or at the UTC date roll
const REFRESH_CHECK_MS = 10 * 60 * 1000
const ISS_POLL_MS = 5000
const ISS_STALE_MS = 15000
const ISS_MAX_FIX_AGE_MS = 2 * 60 * 1000 // a position older than this is a cached answer, not a live one

// ------------------------------------------------------------------ tiny guards (no `any` anywhere)
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null
}
function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number.parseFloat(v) : typeof v === 'number' ? v : Number.NaN
  return Number.isFinite(n) ? n : null
}
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (v) => {
        window.clearTimeout(t)
        resolve(v)
      },
      (e: unknown) => {
        window.clearTimeout(t)
        reject(e instanceof Error ? e : new Error('failed'))
      },
    )
  })
}

// ------------------------------------------------------------------ APOD
const fallbackApod = (reason: string): FetchResult<ApodData> => ({ status: 'fallback', data: FALLBACK_APOD, reason })

type ApodParse =
  | { kind: 'ok'; data: ApodData; imageUrl: string }
  | { kind: 'video-only'; title: string; video: boolean }
  | { kind: 'invalid' }

function parseApod(raw: unknown): ApodParse {
  if (!isRecord(raw)) return { kind: 'invalid' }
  const title = str(raw.title)
  const date = str(raw.date)
  const explanation = str(raw.explanation)
  if (!title || !date || !explanation || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { kind: 'invalid' }
  const copyright = str(raw.copyright)?.replace(/\s+/g, ' ') ?? null
  const isImage = raw.media_type === 'image'
  const isVideo = raw.media_type === 'video'
  const imageUrl = safeHttpsUrl(isImage ? raw.url : raw.thumbnail_url)
  if (!imageUrl) return isImage ? { kind: 'invalid' } : { kind: 'video-only', title, video: isVideo }
  return {
    kind: 'ok',
    imageUrl,
    data: {
      title,
      date,
      caption: explanation,
      credit: copyright ? `Image: ${copyright}` : 'Image: NASA / public domain',
      imageUrl,
      pageUrl: 'https://apod.nasa.gov/apod/',
      videoNote: isImage
        ? null
        : isVideo
          ? 'Today’s entry is a video; this is its still frame.'
          : 'Today’s entry is not a still image; this is its preview.',
    },
  }
}

function asApodData(v: unknown): ApodData | null {
  if (!isRecord(v)) return null
  const title = str(v.title)
  const date = str(v.date)
  const caption = str(v.caption)
  const credit = str(v.credit)
  const pageUrl = str(v.pageUrl)
  const imageUrl = safeHttpsUrl(v.imageUrl)
  if (!title || !date || !caption || !credit || !pageUrl || !imageUrl) return null
  return { title, date, caption, credit, pageUrl, imageUrl, videoNote: str(v.videoNote) }
}

async function loadApod(signal: AbortSignal): Promise<FetchResult<ApodData> | null> {
  const cacheKey = `apod:${todayUtc()}` // scoped to the UTC day, so a new day never serves yesterday's picture
  const cached = readCache(cacheKey, TTL_APOD)
  const cachedData = cached ? asApodData(cached.data) : null
  if (cached && cachedData?.imageUrl) {
    // a cached entry is only trusted once its image still decodes (it is normally a disk-cache hit)
    try {
      await withTimeout(decodeImage(cachedData.imageUrl, signal), 10000)
      return signal.aborted ? null : { status: 'cached', data: cachedData, fetchedAt: cached.at }
    } catch {
      if (signal.aborted) return null
    }
  }
  const failed = readFailure('apod', TTL_FAILURE)
  if (failed) return fallbackApod(failed)

  const res = await fetchJson(APOD_URL, signal, 8000)
  if (signal.aborted) return null
  if (!res.ok) {
    if (res.reason === 'aborted') return null
    writeFailure('apod', res.reason)
    return fallbackApod(res.reason)
  }
  const parsed = parseApod(res.data)
  if (parsed.kind === 'invalid') {
    writeFailure('apod', 'invalid-response')
    return fallbackApod('invalid-response')
  }
  if (parsed.kind === 'video-only') {
    return {
      status: 'fallback',
      reason: 'video',
      data: { ...FALLBACK_APOD, videoNote: `Today’s APOD, “${parsed.title}”, is ${parsed.video ? 'a video' : 'not a still image'}.` },
    }
  }
  try {
    await withTimeout(decodeImage(parsed.imageUrl, signal), 10000)
  } catch {
    return signal.aborted ? null : fallbackApod('image-failed')
  }
  if (signal.aborted) return null
  writeCache(cacheKey, parsed.data)
  return { status: 'live', data: parsed.data, fetchedAt: Date.now() }
}

// ------------------------------------------------------------------ NeoWs
const fallbackNeo = (reason: string): FetchResult<NeoData> => ({ status: 'fallback', data: FALLBACK_NEO, reason })

function toNeoObject(item: unknown): NeoObject | null {
  if (!isRecord(item)) return null
  const approaches = item.close_approach_data
  const first: unknown = Array.isArray(approaches) ? approaches[0] : undefined
  if (!isRecord(first)) return null
  const miss = isRecord(first.miss_distance) ? first.miss_distance : null
  const vel = isRecord(first.relative_velocity) ? first.relative_velocity : null
  const ld = num(miss?.lunar)
  const km = num(miss?.kilometers)
  const v = num(vel?.kilometers_per_second)
  const name = str(item.name)
  if (ld === null || km === null || v === null || !name) return null
  const dia = isRecord(item.estimated_diameter) && isRecord(item.estimated_diameter.meters) ? item.estimated_diameter.meters : null
  return {
    name,
    missDistanceLd: ld,
    missDistanceKm: km,
    velocityKmS: v,
    diameterMinM: num(dia?.estimated_diameter_min),
    diameterMaxM: num(dia?.estimated_diameter_max),
    hazardous: item.is_potentially_hazardous_asteroid === true,
    approachUtc: str(first.close_approach_date_full),
  }
}

function parseNeo(raw: unknown, day: string): NeoData | null {
  if (!isRecord(raw) || !isRecord(raw.near_earth_objects)) return null
  const list: unknown[] = []
  for (const bucket of Object.values(raw.near_earth_objects)) if (Array.isArray(bucket)) list.push(...bucket)
  let closest: NeoObject | null = null
  for (const item of list) {
    const o = toNeoObject(item)
    if (o && (!closest || o.missDistanceLd < closest.missDistanceLd)) closest = o
  }
  const declared = typeof raw.element_count === 'number' && raw.element_count >= 0 ? raw.element_count : list.length
  const count = declared >= list.length ? declared : list.length
  // objects that exist but none of which parses is a feed we do not understand, not "no close approaches"
  if (count > 0 && !closest) return null
  return { date: day, count, closest }
}

function asNeoData(v: unknown): NeoData | null {
  if (!isRecord(v)) return null
  const date = str(v.date)
  const count = num(v.count)
  if (!date || count === null) return null
  if (v.closest === null) return count > 0 ? null : { date, count, closest: null }
  if (!isRecord(v.closest)) return null
  const c = v.closest
  const name = str(c.name)
  const ld = num(c.missDistanceLd)
  const km = num(c.missDistanceKm)
  const vel = num(c.velocityKmS)
  if (!name || ld === null || km === null || vel === null) return null
  return {
    date,
    count,
    closest: {
      name,
      missDistanceLd: ld,
      missDistanceKm: km,
      velocityKmS: vel,
      diameterMinM: num(c.diameterMinM),
      diameterMaxM: num(c.diameterMaxM),
      hazardous: c.hazardous === true,
      approachUtc: str(c.approachUtc),
    },
  }
}

async function loadNeo(signal: AbortSignal): Promise<FetchResult<NeoData> | null> {
  const day = todayUtc()
  const key = `neo:${day}`
  const cached = readCache(key, TTL_NEO)
  const cachedData = cached ? asNeoData(cached.data) : null
  if (cached && cachedData) return { status: 'cached', data: cachedData, fetchedAt: cached.at }
  const failed = readFailure('neo', TTL_FAILURE)
  if (failed) return fallbackNeo(failed)

  const res = await fetchJson(neoUrl(day), signal, 8000)
  if (signal.aborted) return null
  if (!res.ok) {
    if (res.reason === 'aborted') return null
    writeFailure('neo', res.reason)
    return fallbackNeo(res.reason)
  }
  const parsed = parseNeo(res.data, day)
  if (!parsed) {
    writeFailure('neo', 'invalid-response')
    return fallbackNeo('invalid-response')
  }
  writeCache(key, parsed)
  return { status: 'live', data: parsed, fetchedAt: Date.now() }
}

// ------------------------------------------------------------------ ISS
function modelIss(now: number): IssData {
  const p = modelIssGroundTrack(now, FACTS.iss.inclination_deg, FACTS.iss.period_min)
  return {
    lat: p.lat,
    lon: p.lon,
    altitudeKm: FACTS.iss.nominal_altitude_km,
    velocityKmS: FACTS.iss.nominal_velocity_km_s,
    nominal: true,
  }
}

/** A missing timestamp is tolerated; one that is minutes old is not (a stale answer must not be shown as live). */
function isFreshFix(ts: number | null): boolean {
  return ts === null || Date.now() - ts * 1000 <= ISS_MAX_FIX_AGE_MS
}

function parseWhereTheIss(raw: unknown): IssData | null {
  if (!isRecord(raw)) return null
  const lat = num(raw.latitude)
  const lon = num(raw.longitude)
  if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const alt = num(raw.altitude)
  const kmh = num(raw.velocity)
  const ts = num(raw.timestamp)
  if (!isFreshFix(ts)) return null
  const liveReading = alt !== null && kmh !== null && alt > 100 && alt < 2000 && kmh > 10000 && kmh < 40000
  return {
    lat,
    lon,
    altitudeKm: liveReading ? alt : FACTS.iss.nominal_altitude_km,
    velocityKmS: liveReading ? kmh / 3600 : FACTS.iss.nominal_velocity_km_s,
    nominal: !liveReading,
  }
}

function parseOpenNotify(raw: unknown): IssData | null {
  if (!isRecord(raw) || !isRecord(raw.iss_position)) return null
  const lat = num(raw.iss_position.latitude)
  const lon = num(raw.iss_position.longitude)
  if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  if (!isFreshFix(num(raw.timestamp))) return null
  return {
    lat,
    lon,
    altitudeKm: FACTS.iss.nominal_altitude_km,
    velocityKmS: FACTS.iss.nominal_velocity_km_s,
    nominal: true,
  }
}

async function fetchIss(signal: AbortSignal): Promise<IssData | null> {
  const viaHttps = async (): Promise<IssData | null> => {
    const r = await fetchJson(ISS_HTTPS, signal, 4000)
    return r.ok ? parseWhereTheIss(r.data) : null
  }
  const viaHttp = async (): Promise<IssData | null> => {
    const r = await fetchJson(ISS_HTTP, signal, 4000)
    return r.ok ? parseOpenNotify(r.data) : null
  }
  // wheretheiss.at first: it also reports altitude and velocity. Open-Notify (position only) is HTTP-only, so browsers
  // block it on HTTPS pages and it is only the second choice on HTTP origins.
  return (await viaHttps()) ?? (window.location.protocol === 'http:' ? await viaHttp() : null)
}

// ------------------------------------------------------------------ the hook
function initialApod(): FetchResult<ApodData> {
  return fallbackApod(readFailure('apod', TTL_FAILURE) ?? 'pending')
}

function initialNeo(): FetchResult<NeoData> {
  const cached = readCache(`neo:${todayUtc()}`, TTL_NEO)
  const data = cached ? asNeoData(cached.data) : null
  if (cached && data) return { status: 'cached', data, fetchedAt: cached.at }
  return fallbackNeo(readFailure('neo', TTL_FAILURE) ?? 'pending')
}

/** Should a settled APOD / NeoWs result be fetched again? Failures only on a visitor-driven nudge, fresh data only once aged. */
function isDue(r: FetchResult<unknown>, maxAgeMs: number, tried: number, now: number, retryFailures: boolean): boolean {
  if (now - tried < TTL_FAILURE) return false
  if (r.status === 'fallback') return r.reason === 'video' ? now - tried > maxAgeMs : retryFailures
  return now - (r.fetchedAt ?? now) > maxAgeMs
}

/**
 * One owner for every network request. Everything is cancelled through AbortControllers on unmount
 * (including the React StrictMode double invoke) and the ISS poll pauses while the tab is hidden.
 * APOD and NeoWs load once per visit, then a tab that stays open picks them up again when it is shown, when the
 * network returns, and every few minutes once the data has aged (never in a loop while a service is down).
 */
export function useNasaData(): NasaData {
  const [apod, setApod] = useState<FetchResult<ApodData>>(initialApod)
  const [neo, setNeo] = useState<FetchResult<NeoData>>(initialNeo)
  const apodRef = useRef(apod)
  const neoRef = useRef(neo)
  const [iss, setIss] = useState<FetchResult<IssData>>(() => ({
    status: 'fallback',
    data: modelIss(Date.now()),
    reason: 'modelled',
  }))

  useEffect(() => {
    const ac = new AbortController()
    const { signal } = ac
    let apodBusy = false
    let neoBusy = false
    let apodTried = 0
    let neoTried = 0

    const runApod = (): void => {
      if (apodBusy) return
      apodBusy = true
      apodTried = Date.now()
      loadApod(signal)
        .then((r) => {
          if (r && !signal.aborted) {
            apodRef.current = r
            setApod(r)
          }
        })
        .catch(() => undefined)
        .finally(() => {
          apodBusy = false
        })
    }
    const runNeo = (): void => {
      if (neoBusy) return
      neoBusy = true
      neoTried = Date.now()
      loadNeo(signal)
        .then((r) => {
          if (r && !signal.aborted) {
            neoRef.current = r
            setNeo(r)
          }
        })
        .catch(() => undefined)
        .finally(() => {
          neoBusy = false
        })
    }

    const refresh = (retryFailures: boolean): void => {
      if (signal.aborted || document.hidden) return
      const now = Date.now()
      if (isDue(apodRef.current, TTL_APOD, apodTried, now, retryFailures)) runApod()
      const n = neoRef.current
      const dayRolled = n.status !== 'fallback' && n.data.date !== todayUtc(now) && now - neoTried >= TTL_FAILURE
      if (dayRolled || isDue(n, REFRESH_NEO_MS, neoTried, now, retryFailures)) runNeo()
    }
    const onVisible = (): void => refresh(true)
    const onOnline = (): void => refresh(true)

    runApod()
    runNeo()
    const timer = window.setInterval(() => refresh(false), REFRESH_CHECK_MS)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      ac.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  useEffect(() => {
    let stopped = false
    let seq = 0
    let failures = 0
    let inFlight = false
    let pollTimer = 0
    let modelTimer = 0
    let ctl: AbortController | null = null

    const schedule = (ms: number): void => {
      window.clearTimeout(pollTimer)
      pollTimer = window.setTimeout(() => void tick(), ms)
    }

    const tick = async (): Promise<void> => {
      if (stopped || document.hidden || inFlight) return
      inFlight = true
      const mine = ++seq
      const c = new AbortController()
      ctl = c
      const fix = await fetchIss(c.signal)
      if (mine !== seq || stopped || c.signal.aborted) return
      inFlight = false
      if (fix) {
        failures = 0
        setIss({ status: 'live', data: fix, fetchedAt: Date.now() })
      } else {
        failures += 1
      }
      const base = failures === 0 ? ISS_POLL_MS : Math.min(60000, ISS_POLL_MS * 2 ** failures)
      schedule(base * (0.9 + Math.random() * 0.2))
    }

    // Keeps the modelled track moving, and stops claiming "Live" once the last fix is stale.
    const modelTick = (): void => {
      setIss((prev) => {
        const fresh = prev.status === 'live' && Date.now() - (prev.fetchedAt ?? 0) < ISS_STALE_MS
        if (fresh) return prev
        return { status: 'fallback', data: modelIss(Date.now()), reason: failures > 0 ? 'unreachable' : 'modelled' }
      })
    }

    const startTimers = (): void => {
      window.clearInterval(modelTimer)
      modelTimer = window.setInterval(modelTick, ISS_POLL_MS)
      void tick()
    }
    const stopTimers = (): void => {
      window.clearTimeout(pollTimer)
      window.clearInterval(modelTimer)
      seq += 1
      inFlight = false
      ctl?.abort()
    }
    const onVisibility = (): void => {
      if (document.hidden) stopTimers()
      else startTimers()
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (!document.hidden) startTimers()
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisibility)
      stopTimers()
    }
  }, [])

  return { apod, neo, iss }
}
