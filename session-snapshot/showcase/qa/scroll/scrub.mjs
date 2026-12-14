// Scrub the 300vh orbital track at 0..100% and record callout geometry at every step.
// usage: node scrub.mjs WxH [theme] [steps]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')

const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/scroll'
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4391/'
const [W, H] = (process.argv[2] ?? '1366x768').split('x').map(Number)
const THEME = process.argv[3] ?? 'dark'
const STEPS = Number(process.argv[4] ?? 40)
const PHONE = process.env.MOBILE ? process.env.MOBILE === '1' : (W < 500 || H < 500)
mkdirSync(`${OUT}/shots`, { recursive: true })
mkdirSync(`${OUT}/data`, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  hasTouch: PHONE || W < 800,
  isMobile: PHONE,
  colorScheme: THEME,
})
await context.addInitScript((t) => {
  try { localStorage.setItem('orbital-theme', t) } catch {}
}, THEME)
await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort())
const page = await context.newPage()
const errors = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
await page.goto(BASE, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(1200)

// one function, evaluated in the page, that reads everything we care about
const SNAP = `(() => {
  const R = (r) => r && r.width + r.height > 0 ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null
  const textRect = (el) => {
    if (!el) return null
    const rg = document.createRange(); rg.selectNodeContents(el)
    const rects = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5)
    if (!rects.length) return null
    const l = Math.min(...rects.map((q) => q.left)), t = Math.min(...rects.map((q) => q.top))
    const r = Math.max(...rects.map((q) => q.right)), b = Math.max(...rects.map((q) => q.bottom))
    return { l, t, r, b, w: r - l, h: b - t, lines: new Set(rects.map((q) => Math.round(q.top))).size }
  }
  const sticky = document.querySelector('.stage-sticky')
  const header = document.querySelector('.site-header')
  const track = document.getElementById('orbit')
  const ticks = [...sticky.querySelectorAll('.w-12')]
  const tickBox = ticks.length ? ticks.map((e) => e.getBoundingClientRect()).reduce((a, q) => ({ l: Math.min(a.l, q.left), t: Math.min(a.t, q.top), r: Math.max(a.r, q.right), b: Math.max(a.b, q.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }) : null
  const tickWrap = ticks[0] ? ticks[0].closest('[aria-hidden]') : null
  const skip = sticky.querySelector('a[href="#telemetry"]')
  const chromeOp = tickWrap ? Number(getComputedStyle(tickWrap).opacity) : null
  const skipOp = skip ? Number(getComputedStyle(skip).opacity) : null
  const callouts = [...sticky.querySelectorAll('.callout')].map((c, i) => {
    const cs = getComputedStyle(c)
    const kids = {
      micro: c.querySelector('.micro'), title: c.querySelector('.callout-title'),
      big: c.querySelector('.callout-big'), label: c.querySelector('.callout-label'), body: c.querySelector('.callout-body'),
    }
    const parts = {}
    for (const [k, el] of Object.entries(kids)) {
      parts[k] = el && getComputedStyle(el).display !== 'none' ? textRect(el) : null
    }
    return { i, opacity: Number(cs.opacity), transform: cs.transform, box: R(c.getBoundingClientRect()), parts }
  })
  return {
    sy: Math.round(scrollY * 10) / 10, vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth,
    stageTop: Math.round(sticky.getBoundingClientRect().top * 100) / 100, stageH: sticky.getBoundingClientRect().height,
    trackTop: Math.round(track.getBoundingClientRect().top * 10) / 10, trackH: track.getBoundingClientRect().height,
    headerBottom: header.getBoundingClientRect().bottom, chromeOp, skipOp,
    ticks: tickBox, skip: skip ? R(skip.getBoundingClientRect()) : null, callouts,
  }
})()`

// wait until every callout opacity and the chrome opacity stop moving (the scroll spring has settled)
async function settle(min = 450, max = 3500) {
  await page.waitForTimeout(min)
  let last = '', same = 0
  const t0 = Date.now()
  while (Date.now() - t0 < max) {
    const sig = await page.evaluate(() => [...document.querySelectorAll('.callout')].map((c) => getComputedStyle(c).opacity + '|' + getComputedStyle(c).transform).join(';') + '#' + (document.querySelector('.stage-sticky .w-12')?.closest('[aria-hidden]') ? getComputedStyle(document.querySelector('.stage-sticky .w-12').closest('[aria-hidden]')).opacity : ''))
    if (sig === last) { if (++same >= 3) return Date.now() - t0 + min } else { same = 0; last = sig }
    await page.waitForTimeout(90)
  }
  return -1
}

const geo = await page.evaluate(() => {
  const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky')
  return { top0: t.getBoundingClientRect().top + scrollY, span: t.offsetHeight - s.offsetHeight, trackH: t.offsetHeight, stageH: s.offsetHeight }
})

const rows = []
const shotAt = new Set([0, 0.19, 0.53, 0.86, 1])
for (let i = 0; i <= STEPS; i++) {
  const p = i / STEPS
  await page.evaluate(([y]) => scrollTo({ top: y, behavior: 'instant' }), [geo.top0 + geo.span * p])
  const settled = await settle()
  const s = await page.evaluate(SNAP)
  rows.push({ p, settled, ...s })
}
// stage mid-point screenshots (and 0 / 100 %)
for (const p of shotAt) {
  await page.evaluate(([y]) => scrollTo({ top: y, behavior: 'instant' }), [geo.top0 + geo.span * p])
  await settle()
  await page.screenshot({ path: `${OUT}/shots/${W}x${H}-${THEME}-${Math.round(p * 100)}.png` })
}
writeFileSync(`${OUT}/data/${W}x${H}-${THEME}.json`, JSON.stringify({ W, H, THEME, geo, errors, rows }))
console.log(`${W}x${H} ${THEME}: ${rows.length} samples, geo=${JSON.stringify(geo)}, errors=${errors.length}`)
await browser.close()
