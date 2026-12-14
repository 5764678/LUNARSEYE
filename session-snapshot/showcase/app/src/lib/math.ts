export const TAU = Math.PI * 2
export const DEG = Math.PI / 180

export function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

/** Frame-rate independent exponential smoothing factor: identical feel at 60, 120 or 144 Hz. */
export function dampFactor(tauSec: number, dtSec: number): number {
  return 1 - Math.exp(-dtSec / tauSec)
}

/** Deterministic PRNG so the particle field is identical on every load (stable screenshots). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Piecewise curve through keyframes with a smoothstep ease between each pair:
 * the camera glides between stages and rests on them while the callout is readable.
 */
export function sampleKeys(keys: readonly number[], values: readonly number[], x: number): number {
  const last = keys.length - 1
  const first = values[0] ?? 0
  if (x <= (keys[0] ?? 0)) return first
  if (x >= (keys[last] ?? 1)) return values[last] ?? first
  for (let i = 0; i < last; i++) {
    const k0 = keys[i] ?? 0
    const k1 = keys[i + 1] ?? 1
    if (x <= k1) {
      const t = (x - k0) / (k1 - k0)
      const e = t * t * (3 - 2 * t)
      const v0 = values[i] ?? first
      return v0 + ((values[i + 1] ?? v0) - v0) * e
    }
  }
  return values[last] ?? first
}
