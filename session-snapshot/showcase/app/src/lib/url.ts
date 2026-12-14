/** Only https URLs are ever used as image sources; anything else resolves to null. */
export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const u = new URL(value.trim())
    // NASA still lists some old apod.nasa.gov pictures as http://; every nasa.gov host answers on https, so upgrade them
    if (u.protocol === 'http:' && (u.hostname === 'nasa.gov' || u.hostname.endsWith('.nasa.gov'))) u.protocol = 'https:'
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** Resolves once the browser has fetched and decoded the image, rejects otherwise. An abort also stops the download. */
export function decodeImage(src: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('image-failed'))
    if (signal?.aborted) return fail()
    const img = new Image()
    img.decoding = 'async'
    img.referrerPolicy = 'no-referrer'
    const onAbort = () => {
      img.onload = null
      img.onerror = null
      img.removeAttribute('src') // releases the in-flight download
      fail()
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    const done = () => signal?.removeEventListener('abort', onAbort)
    img.onerror = () => {
      done()
      fail()
    }
    img.onload = () => {
      done()
      img
        .decode()
        .then(() => resolve())
        .catch(() => (img.naturalWidth > 0 ? resolve() : fail()))
    }
    img.src = src
  })
}
