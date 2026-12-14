export type FetchOutcome = { ok: true; data: unknown } | { ok: false; reason: string }

/**
 * GET + JSON with every failure mode folded into a reason string instead of a throw:
 * 429, 5xx with a plain-text body, wrong content type, network errors, timeouts and aborts.
 * The caller's AbortSignal (unmount / pause) and an internal timeout both cancel the request.
 */
export async function fetchJson(url: string, parent: AbortSignal, timeoutMs: number): Promise<FetchOutcome> {
  if (parent.aborted) return { ok: false, reason: 'aborted' }
  const ctl = new AbortController()
  let timedOut = false
  const onParentAbort = () => ctl.abort()
  parent.addEventListener('abort', onParentAbort, { once: true })
  const timer = window.setTimeout(() => {
    timedOut = true
    ctl.abort()
  }, timeoutMs)
  try {
    const res = await fetch(url, { signal: ctl.signal, credentials: 'omit' })
    if (res.status === 429) return { ok: false, reason: 'rate-limited' }
    if (!res.ok) return { ok: false, reason: `http-${res.status}` }
    if (!(res.headers.get('content-type') ?? '').includes('json')) return { ok: false, reason: 'non-json' }
    try {
      return { ok: true, data: (await res.json()) as unknown }
    } catch {
      return { ok: false, reason: 'non-json' }
    }
  } catch {
    if (parent.aborted) return { ok: false, reason: 'aborted' }
    return { ok: false, reason: timedOut ? 'timeout' : 'network' }
  } finally {
    window.clearTimeout(timer)
    parent.removeEventListener('abort', onParentAbort)
  }
}
