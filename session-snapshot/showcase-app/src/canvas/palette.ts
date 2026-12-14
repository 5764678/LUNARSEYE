/**
 * Canvas palette. Colours live in CSS variables (the single source of truth for both themes);
 * the engine reads them only when the theme changes, then eases towards them in its own loop.
 */
export const PAL = {
  stroke: 0,
  accent: 3,
  accentLine: 6,
  amber: 9,
  amberLine: 12,
  particle: 15,
  lineA: 18,
  backA: 19,
  partA: 20,
  glowA: 21,
  lineW: 22,
  disc0: 23,
  disc1: 24,
} as const

export const PAL_LEN = 25

const RGB_VARS = ['--cv-stroke', '--cv-accent', '--cv-accent-line', '--cv-amber', '--cv-amber-line', '--cv-particle']
const NUM_VARS = ['--cv-line-a', '--cv-back-a', '--cv-part-a', '--cv-glow-a', '--cv-line-w', '--cv-disc-a0', '--cv-disc-a1']

export function readPalette(out: Float64Array): void {
  const cs = getComputedStyle(document.documentElement)
  RGB_VARS.forEach((name, i) => {
    const parts = cs.getPropertyValue(name).trim().split(/\s+/).map(Number)
    out[i * 3] = Number.isFinite(parts[0]) ? (parts[0] as number) : 255
    out[i * 3 + 1] = Number.isFinite(parts[1]) ? (parts[1] as number) : 255
    out[i * 3 + 2] = Number.isFinite(parts[2]) ? (parts[2] as number) : 255
  })
  NUM_VARS.forEach((name, i) => {
    const v = Number.parseFloat(cs.getPropertyValue(name))
    out[PAL.lineA + i] = Number.isFinite(v) ? v : 0.5
  })
}
