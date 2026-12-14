const PREFIX = 'orbital:v1:'

interface Entry {
  at: number
  data: unknown
}

/** localStorage, so a second tab or a revisit within the TTL spends no quota of the shared NASA demo key. */
function store(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Reads a cached payload if it is younger than ttlMs. Private mode / blocked storage returns null. */
export function readCache(key: string, ttlMs: number): Entry | null {
  try {
    const raw = store()?.getItem(PREFIX + key)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const at = (parsed as { at?: unknown }).at
    if (typeof at !== 'number' || Date.now() - at > ttlMs) return null
    return { at, data: (parsed as { data?: unknown }).data }
  } catch {
    return null
  }
}

export function writeCache(key: string, data: unknown): void {
  try {
    store()?.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }))
  } catch {
    /* storage full or blocked: the cache is an optimisation, never a requirement */
  }
}

/** A recent failure marker stops reloads from hammering a rate-limited public key. */
export function readFailure(key: string, ttlMs: number): string | null {
  const hit = readCache(`${key}:fail`, ttlMs)
  return hit && typeof hit.data === 'string' ? hit.data : null
}

export function writeFailure(key: string, reason: string): void {
  writeCache(`${key}:fail`, reason)
}
