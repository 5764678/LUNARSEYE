import type { FetchResult, NasaData } from '../hooks/nasaContext'
import { fmtAgo } from './format'

export type StatusLevel = 'live' | 'partial' | 'reference'

export interface StatusSummary {
  level: StatusLevel
  label: string
  lines: { name: string; text: string }[]
}

const REASONS: Record<string, string> = {
  'rate-limited': 'the shared NASA demo key is rate limited',
  timeout: 'the request timed out',
  network: 'the network is unreachable',
  'non-json': 'the service returned an error page',
  'invalid-response': 'the response was not in the expected shape',
  'image-failed': 'today’s image could not be loaded',
  video: 'today’s entry is a video',
  pending: 'waiting for NASA',
  modelled: 'no live position yet',
  unreachable: 'the position feed is unreachable',
}

export function reasonText(reason: string | undefined): string {
  if (!reason) return 'unavailable'
  if (reason.startsWith('http-')) return `the service answered ${reason.slice(5)}`
  return REASONS[reason] ?? 'unavailable'
}

function describe(name: string, r: FetchResult<unknown>, now: number, referenceNoun: string): string {
  if (r.status === 'live') return `${name}: live, updated ${fmtAgo(now - (r.fetchedAt ?? now))}`
  if (r.status === 'cached') return `${name}: cached, fetched ${fmtAgo(now - (r.fetchedAt ?? now))}`
  return `${name}: ${referenceNoun} (${reasonText(r.reason)})`
}

export function summarizeStatus(d: NasaData, now: number): StatusSummary {
  const all = [d.apod.status, d.neo.status, d.iss.status]
  const live = all.filter((s) => s === 'live').length
  const cached = all.filter((s) => s === 'cached').length
  const level: StatusLevel = live === 0 && cached === 0 ? 'reference' : live > 0 && live + cached === 3 ? 'live' : 'partial'
  const label = level === 'live' ? 'Live' : level === 'reference' ? 'Reference' : live > 0 ? 'Partly live' : 'Cached'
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
