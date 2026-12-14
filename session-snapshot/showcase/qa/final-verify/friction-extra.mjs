import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const R = {}

// scroll restoration repeatability
R.reload = []
for (const y of [1700, 1551, 3000, 1700, 1551]) {
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y); await sleep(page, 1200)
  await page.reload({ waitUntil: 'load' }); await sleep(page, 2500)
  const r = await page.evaluate(() => ({ y: Math.round(scrollY), ops: [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)) }))
  R.reload.push({ from: y, ...r })
  await context.close()
}
console.log('reload', JSON.stringify(R.reload))

// hover rules (fixed walker) + caption sizes + mobile card headers
{
  const { page, context } = await newPage(browser, { width: 390, height: 844, touch: true })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 2000)
  R.mobile = await page.evaluate(() => {
    let uncond = [], cond = 0
    const walk = (rs, inHover) => {
      for (const r of rs) {
        if (r instanceof CSSStyleRule) { if (r.selectorText.includes(':hover')) { if (inHover) cond++; else uncond.push(r.selectorText.slice(0, 50)) } }
        else if (r.cssRules) walk(r.cssRules, inHover || /hover/.test(r.conditionText ?? r.media?.mediaText ?? ''))
      }
    }
    for (const ss of document.styleSheets) { try { walk(ss.cssRules, false) } catch { /* cross-origin */ } }
    const find = (txt) => [...document.querySelectorAll('p, span, div')].find((e) => e.children.length === 0 && e.textContent.trim().startsWith(txt))
    const px = (e) => (e ? getComputedStyle(e).fontSize : null)
    const lines = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size }
    const lab = (id) => { const e = document.getElementById(id); return e ? { lines: lines(e), h: Math.round(e.getBoundingClientRect().height) } : null }
    return {
      hoverUnconditioned: uncond, hoverInsideMedia: cond,
      captionNominal: px(find('Nominal 408')), captionRelative: px(find('Relative to Earth')), captionSeen: px(find('Seen by the MEDA')),
      labels: { rover: lab('rover-label'), iss: lab('iss-label'), neo: lab('neo-label') },
      headerBox: ['rover-label', 'iss-label'].map((id) => { const h = document.getElementById(id)?.closest('header, div'); return h ? Math.round(h.getBoundingClientRect().height) : null }),
    }
  })
  console.log('mobile', JSON.stringify(R.mobile))
  await context.close()
}

// ISS digits with a moving ISS mock
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  let n = 0
  const body = () => {
    n++
    const t = Math.floor(Date.now() / 1000)
    return JSON.stringify({ name: 'iss', id: 25544, latitude: -16.5 + n * 0.37, longitude: -153.1 + n * 0.93, altitude: 423.1 + (n % 3) * 0.2, velocity: 27600 + n * 3, visibility: 'daylight', footprint: 4500, timestamp: t, daynum: 2461000, solar_lat: -23, solar_lon: 40, units: 'kilometers' })
  }
  await context.route('https://api.wheretheiss.at/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: body() }))
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  await page.evaluate(() => document.querySelector('article[aria-labelledby="iss-label"]').scrollIntoView({ behavior: 'instant', block: 'center' }))
  await sleep(page, 1500)
  await page.evaluate(() => {
    window.__mut = []
    const t0 = performance.now()
    new MutationObserver((l) => window.__mut.push([Math.round(performance.now() - t0), l.length])).observe(document.querySelector('article[aria-labelledby="iss-label"]'), { subtree: true, childList: true, characterData: true })
  })
  await sleep(page, 30000)
  const mut = await page.evaluate(() => window.__mut)
  const bursts = []
  for (const [t] of mut) { if (!bursts.length || t - bursts.at(-1).end > 400) bursts.push({ start: t, end: t }); else bursts.at(-1).end = t }
  R.issDigits = { requests: n, bursts: bursts.length, burstMs: bursts.map((b) => b.end - b.start + 1), windowMs: 30000, mutations: mut.reduce((a, b) => a + b[1], 0) }
  console.log('issDigits', JSON.stringify(R.issDigits))
  await context.close()
}
writeFileSync(`${OUT}/friction-extra.json`, JSON.stringify(R, null, 1))
await browser.close()
