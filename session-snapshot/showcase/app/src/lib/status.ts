import type { FetchResult, FetchStatus, NasaData } from '../hooks/nasaContext'
import { fmtAgo } from './format'

export type StatusLevel = 'live' | 'partial' | 'reference'

export interface StatusSummary {
  level: StatusLevel
  label: string
  lines: { name: string; text: string }[]
}

/** A "live" fetch older than this is described as merely fetched earlier: the page may have been open for hours. */
export const LIVE_FRESH_MS = 15 * 60 * 1000

/** The status a result can honestly claim at `now`: a live fetch that has aged out counts as cached. */
export function effectiveStatus(r: FetchResult<unknown>, now: number): FetchStatus {
  if (r.status === 'live' && now - (r.fetchedAt ?? now) > LIVE_FRESH_MS) return 'cached'
  return r.status
}

const REASONS: Record<string, string> = {
  'rate-limited': 'the shared NASA demo key is rate limited',
  timeout: 'the request timed out',
  network: 'the network is unreachable',
  'non-json': 'the service returned an error page',
  'invalid-response': 'the response was not in the expected shape',
  'image-failed': 'today’s image could not be loaded',
  video: 'today’s entry is not a still image',
  pending: 'waiting for NASA',
  modelled: 'no live position yet',
  unreachable: 'the position feed is unreachable',
}

function reasonText(reason: string | undefined): string {
  if (!reason) return 'unavailable'
  if (reason.startsWith('http-')) return `the service answered ${reason.slice(5)}`
  return REASONS[reason] ?? 'unavailable'
}

function describe(name: string, r: FetchResult<unknown>, now: number, referenceNoun: string): string {
  const status = effectiveStatus(r, now)
  if (status === 'live') return `${name}: live, updated ${fmtAgo(now - (r.fetchedAt ?? now))}`
  if (status === 'cached') return `${name}: ${r.status === 'live' ? 'fetched' : 'cached, fetched'} ${fmtAgo(now - (r.fetchedAt ?? now))}`
  return `${name}: ${referenceNoun} (${reasonText(r.reason)})`
}

export function summarizeStatus(d: NasaData, now: number): StatusSummary {
  const all = [d.apod, d.neo, d.iss].map((r) => effectiveStatus(r, now))
  const live = all.filter((s) => s === 'live').length
  const cached = all.filter((s) => s === 'cached').length
  // until the first two requests settle the honest answer is "not known yet", not a flash of amber
  const connecting = d.apod.reason === 'pending' || d.neo.reason === 'pending'
  const level: StatusLevel =
    connecting || (live === 0 && cached === 0) ? 'reference' : live > 0 && live + cached === 3 ? 'live' : 'partial'
  const label = connecting
    ? 'Connecting'
    : level === 'live'
      ? 'Live'
      : level === 'reference'
        ? 'Reference'
        : live > 0
          ? 'Partly live'
          : 'Cached'
  return {
    level,
    label,
    lines: [
      { name: 'APOD', text: describe('Picture of the day', d.apod, now, 'reference image') },
      { name: 'NeoWs', text: describe('Near-Earth objects', d.neo, now, 'reference record') },
      { name: 'ISS', text: describe('Station position', d.iss, now, 'modelled track') },
    ],
  }
}
