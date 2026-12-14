import { chromium, mkPage, text, json } from './lib.mjs'
const b = await chromium.launch()
const down = (r) => r.abort('connectionrefused')
const states = { live: {}, partial: { apod: (r) => text(r, 'x', 503) }, reference: { apod: (r) => text(r, 'x', 503), neo: (r) => text(r, 'x', 503), iss: down, notify: down } }
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const cr = (a, bb) => { const [x, y] = [L(a), L(bb)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const rgb = (s) => s.match(/[\d.]+/g).map(Number)
const rows = []
for (const theme of ['dark', 'light']) for (const [name, h] of Object.entries(states)) for (const w of [390, 1366]) {
  const { page, context } = await mkPage(b, { width: w, height: 800, theme, h })
  await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
  await page.waitForTimeout(w === 390 ? 5500 : 5500)
  const r = await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label^="Data status"]')
    const dot = btn.querySelector('span[aria-hidden]')
    const label = btn.querySelectorAll('span[aria-hidden]')[1]
    const hdr = document.querySelector('header')
    return { dot: getComputedStyle(dot).backgroundColor, dotOp: getComputedStyle(dot).opacity, hdr: getComputedStyle(hdr).backgroundColor, label: label ? getComputedStyle(label).display : 'n/a', labelColor: label ? getComputedStyle(label).color : null, text: btn.getAttribute('aria-label') }
  })
  const page_bg = theme === 'dark' ? [0, 0, 0] : [255, 255, 255]
  const hc = rgb(r.hdr); const a = hc[3] ?? 1
  const eff = [0, 1, 2].map((i) => Math.round(hc[i] * a + page_bg[i] * (1 - a)))
  rows.push({ theme, state: name, w, aria: r.text, dot: r.dot, labelDisplay: r.label, dotVsHeaderContrast: Number(cr(rgb(r.dot).slice(0, 3), eff).toFixed(2)), labelContrast: r.labelColor ? Number(cr(rgb(r.labelColor).slice(0, 3), eff).toFixed(2)) : null })
  if (w === 390) await page.screenshot({ path: `shots/dot-${theme}-${name}-390.png`, clip: { x: 0, y: 0, width: 390, height: 56 } })
  await context.close()
}
console.table(rows)
await b.close()
