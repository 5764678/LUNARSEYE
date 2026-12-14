// usage: BASE_URL=... node scrub.mjs WxH theme
import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const [W, H] = (process.argv[2] ?? '1366x768').split('x').map(Number)
const theme = process.argv[3] ?? 'dark'
const STEPS = 40
const browser = await chromium.launch()
const { page, logs, context } = await newPage(browser, { width: W, height: H, theme, touch: W < 500 })
await page.goto(BASE, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await sleep(page, 1500)
const geo = await page.evaluate(() => {
  const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky')
  return { top0: t.getBoundingClientRect().top + scrollY, span: t.offsetHeight - s.offsetHeight }
})
const SNAP = () => {
  const tr = (el) => {
    if (!el || getComputedStyle(el).display === 'none') return null
    const rg = document.createRange(); rg.selectNodeContents(el)
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5)
    if (!rs.length) return null
    const bb = el.getBoundingClientRect()
    return { l: Math.min(...rs.map((q) => q.left)), t: Math.min(...rs.map((q) => q.top)), r: Math.max(...rs.map((q) => q.right)), b: Math.max(...rs.map((q) => q.bottom)), box: { l: bb.left, t: bb.top, r: bb.right, b: bb.bottom } }
  }
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
  const sticky = document.querySelector('.stage-sticky')
  const header = document.querySelector('.site-header, header')
  const ticks = [...sticky.querySelectorAll('button[aria-label^="Go to stage"]')]
  const tb = ticks.map(box)
  const tickBox = tb.length ? { l: Math.min(...tb.map((q) => q.l)), t: Math.min(...tb.map((q) => q.t)), r: Math.max(...tb.map((q) => q.r)), b: Math.max(...tb.map((q) => q.b)) } : null
  const skip = sticky.querySelector('a[href="#telemetry"]')
  const chromeOp = ticks[0] ? Number(getComputedStyle(ticks[0].closest('div.pointer-events-none')).opacity) : 0
  const callouts = [...sticky.querySelectorAll('.callout')].map((c, i) => ({
    i, op: Number(getComputedStyle(c).opacity),
    parts: Object.fromEntries(Object.entries({ micro: '.micro', title: '.callout-title', big: '.callout-big', label: '.callout-label', body: '.callout-body' }).map(([k, s]) => [k, tr(c.querySelector(s))])),
  }))
  return { stageTop: sticky.getBoundingClientRect().top, hb: header.getBoundingClientRect().bottom, vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth, chromeOp, tickBox, skip: box(skip), callouts }
}
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1
const issues = []
let maxVisible = 0, minHeaderClear = 1e9, minChromeClear = 1e9, minEdge = 1e9, pinnedBad = 0, vis = []
for (let i = 0; i <= STEPS; i++) {
  const p = i / STEPS
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), geo.top0 + geo.span * p)
  // wait for spring
  let last = '', same = 0
  for (let k = 0; k < 40 && same < 3; k++) {
    await sleep(page, 90)
    const sig = await page.evaluate(() => [...document.querySelectorAll('.callout')].map((c) => getComputedStyle(c).opacity + getComputedStyle(c).transform).join(';'))
    if (sig === last) same++; else { same = 0; last = sig }
  }
  await sleep(page, 150)
  const s = await page.evaluate(SNAP)
  if (Math.abs(s.stageTop) > 0.5) pinnedBad++
  if (s.docW > s.vw) issues.push({ p, why: 'horizontal overflow', docW: s.docW, vw: s.vw })
  const shown = s.callouts.filter((c) => c.op > 0.05)
  maxVisible = Math.max(maxVisible, shown.length)
  vis.push(shown.map((c) => `${c.i + 1}@${c.op.toFixed(2)}`).join('+') || '-')
  if (shown.length > 1) issues.push({ p, why: 'two callouts visible', shown: shown.map((c) => [c.i, c.op]) })
  for (const c of shown) {
    const ps = Object.entries(c.parts).filter(([, v]) => v)
    for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) if (inter(ps[a][1].box, ps[b][1].box)) issues.push({ p, why: `parts overlap ${ps[a][0]}/${ps[b][0]}`, c: c.i })
    for (const [k, v] of ps) {
      minHeaderClear = Math.min(minHeaderClear, v.t - s.hb)
      minEdge = Math.min(minEdge, v.l, s.vw - v.r, s.vh - v.b)
      if (v.t < s.hb) issues.push({ p, why: `${k} under header`, c: c.i, top: v.t, hb: s.hb })
      if (v.l < 0 || v.r > s.vw || v.b > s.vh) issues.push({ p, why: `${k} off viewport`, c: c.i })
      if (s.chromeOp > 0.05) {
        if (inter(v, s.tickBox)) issues.push({ p, why: `${k} overlaps ticks`, c: c.i })
        if (inter(v, s.skip)) issues.push({ p, why: `${k} overlaps skip link`, c: c.i })
        for (const ch of [s.tickBox, s.skip]) if (ch) minChromeClear = Math.min(minChromeClear, v.t - ch.b)
      }
    }
  }
  if (s.tickBox && s.skip && s.chromeOp > 0.05 && inter(s.tickBox, s.skip)) issues.push({ p, why: 'ticks overlap skip link' })
}
// screenshots at stage midpoints for the record
for (const p of [0.18, 0.51, 0.835]) {
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), geo.top0 + geo.span * p)
  await sleep(page, 1500)
  await page.screenshot({ path: `${OUT}/shots/scrub-${W}x${H}-${theme}-${Math.round(p * 100)}.png` })
}
const res = { W, H, theme, samples: STEPS + 1, maxVisible, minHeaderClear: Math.round(minHeaderClear), minChromeClear: Math.round(minChromeClear), minEdge: Math.round(minEdge), pinnedBad, issues: issues.length, firstIssues: issues.slice(0, 5), consoleLogs: logs.filter((l) => !/Failed to load resource/.test(l)), visibility: vis.join(' ') }
console.log(JSON.stringify(res))
writeFileSync(`${OUT}/scrub-${W}x${H}-${theme}.json`, JSON.stringify(res, null, 1))
await browser.close()
