const numberFormats = new Map<number, Intl.NumberFormat>()

function nf(decimals: number): Intl.NumberFormat {
  let f = numberFormats.get(decimals)
  if (!f) {
    f = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    numberFormats.set(decimals, f)
  }
  return f
}

const MINUS = '−'

/** Fixed decimals with grouping and a typographic minus sign. */
export function fmtNum(value: number, decimals = 0): string {
  const out = nf(decimals).format(value)
  return out.startsWith('-') ? MINUS + out.slice(1) : out
}

export function fmtLat(lat: number): string {
  return `${nf(2).format(Math.abs(lat))}° ${lat < 0 ? 'S' : 'N'}`
}

export function fmtLon(lon: number): string {
  return `${nf(2).format(Math.abs(lon))}° ${lon < 0 ? 'W' : 'E'}`
}

export function fmtAgo(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** "2026-12-13" -> "13 Dec 2026" (always UTC, never shifted by the visitor's time zone). */
export function fmtIsoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return dateFormat.format(new Date(Date.UTC(y, m - 1, d)))
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

export function fmtClock(d: Date): string {
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`
}

export function todayUtc(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}
