/** Only https URLs are ever used as image sources; anything else resolves to null. */
export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const u = new URL(value.trim())
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** Resolves once the browser has fetched and decoded the image, rejects otherwise. */
export function decodeImage(src: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.referrerPolicy = 'no-referrer'
    const fail = () => reject(new Error('image-failed'))
    signal?.addEventListener('abort', fail, { once: true })
    img.onerror = fail
    img.onload = () => {
      img
        .decode()
        .then(() => resolve())
        .catch(() => (img.naturalWidth > 0 ? resolve() : fail()))
    }
    img.src = src
  })
}
