// Layout stability: pre-populated vs live heights, chip text swap, NEO edge cases, status label, ISS nominal.
import { chromium, newPage, settle } from '../../tests/harness.mjs'

const BASE = 'http://127.0.0.1:4961/'
const browser = await chromium.launch()
const note = (k, v) => console.log(k, JSON.stringify(v))

const measure = (page) =>
  page.evaluate(() => {
    const h = (sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().height ?? -1)
    return {
      apod: h('article[aria-labelledby="apod-title"]'),
      neo: h('article[aria-labelledby="neo-label"]'),
      iss: h('article[aria-labelledby="iss-label"]'),
      rover: h('article[aria-labelledby="rover-label"]'),
      doc: document.documentElement.scrollHeight,
    }
  })

for (const [w, h] of [[1366, 768], [1024, 768], [768, 1024], [390, 844], [320, 568]]) {
  const { page, context, logs } = await newPage(browser, { width: w, height: h, touch: w < 500 })
  for (const pat of ['https://api.nasa.gov/**', 'https://api.wheretheiss.at/**', 'https://apod.nasa.gov/**']) {
    await context.route(pat, async (route) => {
      await new Promise((r) => setTimeout(r, 900))
      await route.fallback()
    })
  }
  await page.addInitScript(() => {
    window.__cls = 0
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto(BASE)
  await page.waitForTimeout(350)
  const pre = await measure(page)
  await page.waitForTimeout(3500)
  const fin = await measure(page)
  const cls = await page.evaluate(() => +window.__cls.toFixed(4))
  const delta = Object.fromEntries(Object.keys(pre).map((k) => [k, fin[k] - pre[k]]))
  note(`heights-${w}`, { pre, fin, delta, cls, logs })

  // swap chip text to the longest variants and see if any header grows
  const before = await page.evaluate(() => [...document.querySelectorAll('article h3.micro')].map((e) => Math.round(e.closest('article').firstElementChild.getBoundingClientRect().height)))
  await page.evaluate(() => {
    for (const art of document.querySelectorAll('article[aria-labelledby="neo-label"],article[aria-labelledby="iss-label"]')) {
      const chip = art.firstElementChild.lastElementChild
      chip.lastChild.textContent = 'Fetched · 12 min ago'
    }
  })
  const after = await page.evaluate(() => [...document.querySelectorAll('article h3.micro')].map((e) => Math.round(e.closest('article').firstElementChild.getBoundingClientRect().height)))
  note(`header-heights-${w}`, { before, after })
  await context.close()
}

// NEO edge cases through route overrides
async function withNeo(body, label, w = 1366) {
  const { page, context, logs } = await newPage(browser, { width: w, height: 768 })
  await context.route('https://api.nasa.gov/neo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }))
  await page.goto(BASE)
  await settle(page, 2500)
  const r = await page.evaluate(() => {
    const a = document.querySelector('article[aria-labelledby="neo-label"]')
    return { text: a.innerText.replace(/\n+/g, ' | ').slice(0, 420), chip: a.querySelector('h3').nextElementSibling?.textContent }
  })
  note(label, { ...r, logs })
  await context.close()
}
const item = (name, ld, km, extra = {}) => ({
  name, is_potentially_hazardous_asteroid: false, estimated_diameter: { meters: { estimated_diameter_min: 10, estimated_diameter_max: 22 } },
  close_approach_data: [{ close_approach_date_full: '2026-Dec-14 05:07', relative_velocity: { kilometers_per_second: '10.1' }, miss_distance: { lunar: String(ld), kilometers: String(km) } }], ...extra,
})
await withNeo({ element_count: 1, near_earth_objects: { '2026-12-14': [item('(2026 AB)', 'abc', 'x')] } }, 'neo-nan')
await withNeo({ element_count: 5, near_earth_objects: {} }, 'neo-count-mismatch')
await withNeo({ element_count: 1, near_earth_objects: { '2026-12-14': [item('(2026 AB)', 0.012, 4700)] } }, 'neo-tiny')
await withNeo({ element_count: 1, near_earth_objects: { '2026-12-14': [{ ...item('(2026 AB)', 10.4, 4000000), estimated_diameter: {} }] } }, 'neo-no-diameter')
await withNeo({ element_count: 0, near_earth_objects: { '2026-12-14': [] } }, 'neo-zero')

// ISS: nominal labelling when only lat/lon, stale timestamp rejected, status labels
async function withIss(handler, label) {
  const { page, context, logs } = await newPage(browser, { width: 1366, height: 768 })
  await context.route('https://api.wheretheiss.at/**', handler)
  await page.goto(BASE)
  await settle(page, 2500)
  const r = await page.evaluate(() => {
    const a = document.querySelector('article[aria-labelledby="iss-label"]')
    return { text: a.innerText.replace(/\n+/g, ' | ').slice(0, 400), status: document.querySelector('[role=status]')?.textContent }
  })
  note(label, { ...r, logs })
  await context.close()
}
const ok = (obj) => (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(obj) })
const now = Math.floor(Date.now() / 1000)
await withIss(ok({ latitude: 10, longitude: 20, timestamp: now }), 'iss-latlon-only')
await withIss(ok({ latitude: 10, longitude: 20, altitude: 420.5, velocity: 27600, timestamp: now }), 'iss-full')
await withIss(ok({ latitude: 10, longitude: 20, altitude: 420.5, velocity: 27600, timestamp: now - 3600 }), 'iss-old-fix')

// status label while connecting (stall all APIs)
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  for (const pat of ['https://api.nasa.gov/**', 'https://api.wheretheiss.at/**']) await context.route(pat, () => {})
  await page.goto(BASE)
  await page.waitForTimeout(400)
  note('status-connecting', await page.evaluate(() => document.querySelector('[role=status]')?.textContent))
  await context.close()
}

// APOD: http nasa url upgraded; localStorage cache written
{
  const { page, context, logs } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE)
  await settle(page, 2500)
  note('cache-keys', await page.evaluate(() => Object.keys(localStorage)))
  note('session-keys', await page.evaluate(() => Object.keys(sessionStorage)))
  note('logs', logs)
  await context.close()
}
await browser.close()
