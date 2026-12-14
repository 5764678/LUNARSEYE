import { createRequire } from 'node:module'
const require = createRequire('/opt/node22/lib/node_modules/')
export const { chromium } = require('playwright')
export const BASE = 'http://127.0.0.1:38541/'
export const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/theme'
process.env.BASE_URL = BASE
export { newPage, positions, settle } from '../../tests/harness.mjs'
export const VPS = [
  { name: 'd1440', width: 1440, height: 900, touch: false },
  { name: 'm390', width: 390, height: 844, touch: true },
]
export const THEMES = ['dark', 'light']
export const scrollTo = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y)
// relative luminance / contrast
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
export const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
export const ratio = (a, b) => { const la = lum(a), lb = lum(b); const [hi, lo] = la > lb ? [la, lb] : [lb, la]; return (hi + 0.05) / (lo + 0.05) }
