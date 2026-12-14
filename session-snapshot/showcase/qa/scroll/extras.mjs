// Extra scroll checks: reduced-motion layout, reload mid-track (spring seeding), keyboard focus into the pinned stage,
// and a dry-run of the proposed #orbit anchor fix (injected CSS only, app source untouched).
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/scroll'
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4391/'
const browser = await chromium.launch()
const all = {}

async function open(w, h, extra = {}) {
  const phone = w < 500 || h < 500
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: 'dark', ...extra })
  await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort())
  const page = await context.newPage()
  return { context, page }
}
const settleScroll = async (page) => {
  let last = -1, same = 0
  for (let i = 0; i < 80 && same < 4; i++) { await page.waitForTimeout(100); const y = await page.evaluate(() => scrollY); same = y === last ? same + 1 : 0; last = y }
}
const prog = () => {
  const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky')
  if (!s) return null
  return +((scrollY - (t.getBoundingClientRect().top + scrollY)) / (t.offsetHeight - s.offsetHeight)).toFixed(3)
}

// A. reduced motion: no pin, cards stack; check overflow and overlaps, #orbit landing under header
all.reduced = []
for (const [w, h] of [[1366, 768], [768, 1024], [360, 640], [844, 390]]) {
  const { context, page } = await open(w, h, { reducedMotion: 'reduce' })
  await page.goto(BASE, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800)
  const r = await page.evaluate(() => {
    const sec = document.getElementById('orbit')
    const cards = [...sec.querySelectorAll('li')].map((l) => l.getBoundingClientRect())
    const overlap = cards.some((a, i) => cards.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1))
    return { sticky: !!document.querySelector('.stage-sticky'), docW: document.documentElement.scrollWidth, vw: innerWidth, cards: cards.length, overlap, clipped: cards.some((c) => c.left < 0 || c.right > innerWidth), secH: sec.offsetHeight }
  })
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  const link = page.locator('nav[aria-label="Primary"] a[href="#orbit"]')
  if (await link.isVisible().catch(() => false)) await link.click(); else { await page.locator('button[aria-controls="section-menu"]').click(); await page.locator('#section-menu a[href="#orbit"]').click() }
  await settleScroll(page)
  r.anchor = await page.evaluate(() => { const s = document.getElementById('orbit'), hd = document.querySelector('.site-header').getBoundingClientRect().bottom, h2 = s.querySelector('h2#orbit-title'); return { sectionTop: +s.getBoundingClientRect().top.toFixed(1), headerBottom: hd, headingTop: +h2.getBoundingClientRect().top.toFixed(1) } })
  all.reduced.push({ vp: `${w}x${h}`, ...r })
  await context.close()
}

// B. reload mid-track: does the spring start at the right place or glide from 0?
{
  const { context, page } = await open(1366, 768)
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(800)
  await page.evaluate(() => { const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky'); scrollTo({ top: t.getBoundingClientRect().top + scrollY + (t.offsetHeight - s.offsetHeight) * 0.53, behavior: 'instant' }) })
  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'load' })
  const samples = []
  for (const ms of [100, 300, 600, 1000, 1600, 2500]) {
    await page.waitForTimeout(ms === 100 ? 100 : 0)
    samples.push(await page.evaluate((ms) => ({ ms, sy: Math.round(scrollY), c: [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)) }), ms))
    await page.waitForTimeout(ms === 100 ? 200 : ms === 300 ? 300 : ms === 600 ? 400 : ms === 1000 ? 600 : 900)
  }
  all.reloadMid = samples
  await context.close()
}

// C. keyboard: Tab from the top; where does focus land in the stage, and is the focused link visible?
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const { context, page } = await open(w, h)
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(900)
  const seq = []
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(250)
    const a = await page.evaluate(() => {
      const el = document.activeElement
      if (!el) return null
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
      const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky')
      const p = s ? +((scrollY - (t.getBoundingClientRect().top + scrollY)) / (t.offsetHeight - s.offsetHeight)).toFixed(3) : null
      return { el: (el.getAttribute('href') ?? el.getAttribute('aria-label') ?? el.tagName).slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom), opacity: +Number(cs.opacity).toFixed(2), scrollY: Math.round(scrollY), progress: p }
    })
    seq.push(a)
    if (a && a.el === '#telemetry' && seq.filter((x) => x?.el === '#telemetry').length >= 3) break
  }
  all['tab-' + w + 'x' + h] = seq
  await context.close()
}

// D. dry run of the proposed fix: #orbit { scroll-margin-top: -25svh } lands in stage 1's hold; chrome appears
for (const [w, h] of [[1366, 768], [360, 640], [844, 390]]) {
  const { context, page } = await open(w, h, { bypassCSP: true })
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(900)
  const res = {}
  for (const mode of ['current', 'fixed']) {
    if (mode === 'fixed') await page.addStyleTag({ content: '#orbit{scroll-margin-top:-25svh !important}' })
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(500)
    await page.evaluate(() => { location.hash = '' })
    const link = page.locator('nav[aria-label="Primary"] a[href="#orbit"]')
    if (await link.isVisible().catch(() => false)) await link.click(); else { await page.locator('button[aria-controls="section-menu"]').click(); await page.locator('#section-menu a[href="#orbit"]').click() }
    await settleScroll(page); await page.waitForTimeout(1600)
    res[mode] = await page.evaluate(prog_src(), null)
  }
  all['fixdry-' + w + 'x' + h] = res
  await context.close()
}
function prog_src() {
  return `(() => { const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky'); const p = (scrollY - (t.getBoundingClientRect().top + scrollY)) / (t.offsetHeight - s.offsetHeight); return { progress: +p.toFixed(3), stageTop: s.getBoundingClientRect().top, callouts: [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)) } })()`
}

writeFileSync(`${OUT}/data/extras.json`, JSON.stringify(all, null, 1))
console.log('done')
await browser.close()
