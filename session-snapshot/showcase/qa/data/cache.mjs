import { chromium, mkPage, snap, gotoTele, real, json, text, sleep, APOD_OK, NEO_REAL, BASE } from './lib.mjs'
const b = await chromium.launch()
const out = {}
const apodData = { title: 'Cached Nebula From This Morning', date: '2026-12-14', caption: 'Cached caption text for the QA harness, a few words long.', credit: 'Image: Cache Observer', pageUrl: 'https://apod.nasa.gov/apod/', imageUrl: 'https://apod.nasa.gov/apod/image/2612/Example_1024.jpg', videoNote: null }
const neoData = { date: new Date().toISOString().slice(0, 10), count: 7, closest: { name: '(2024 CACHED)', missDistanceLd: 12.3, missDistanceKm: 4727000, velocityKmS: 8.11, diameterMinM: 30, diameterMaxM: 60, hazardous: false, approachUtc: '2026-Dec-14 09:15', detailUrl: null } }
const seedFn = (arg) => {
  if (sessionStorage.getItem('__seeded')) return
  sessionStorage.setItem('__seeded', '1')
  const now = Date.now()
  for (const [k, v] of Object.entries(arg.entries)) sessionStorage.setItem('orbital:v1:' + k, typeof v === 'string' ? v : JSON.stringify({ at: now - v.ageMs, data: v.data }))
  if (arg.run) new Function(arg.run)()
}
const H = 3600e3
async function run(label, entries, { h = {}, run = null, wait = 3500, vp = [1366, 768], reload = false, extraInit = null } = {}) {
  const { page, context, logs, counts, failed } = await mkPage(b, { width: vp[0], height: vp[1], h, seed: { fn: seedFn, arg: { entries, run } }, extraInit })
  const timeline = []
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  const sample = async (tag) => timeline.push({ tag, ...(await page.evaluate(() => {
    const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
    return { dot: document.querySelector('button[aria-label^="Data status"]')?.getAttribute('aria-label')?.replace('Data status: ', '').replace('. Show sources', ''), apod: t(document.querySelector('#apod-title')), apodProv: t(document.querySelector('article[aria-labelledby="apod-title"] .micro.inline-flex')), neoProv: t(document.querySelector('article[aria-labelledby="neo-label"] .micro.inline-flex')), neoCount: t(document.querySelector('article[aria-labelledby="neo-label"] .tnum')) }
  })) })
  await page.waitForTimeout(60); await sample('t+60ms')
  await page.waitForTimeout(400); await sample('t+0.5s')
  await page.waitForTimeout(wait); await gotoTele(page, { settleMs: 800 })
  const s = await snap(page)
  await sample('final')
  let afterReload = null
  if (reload) {
    const before = { apod: counts.apod, neo: counts.neo }
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
    afterReload = { newApodReq: counts.apod - before.apod, newNeoReq: counts.neo - before.neo }
  }
  out[label] = { timeline, dot: s.dotLabel, prov: s.prov, apod: s.apodTitle, badge: s.apodBadge, popover: s.popover, neo: s.neoText.slice(18, 70), counts: { apod: counts.apod, neo: counts.neo, img: counts.img }, cls: s.cls, broken: s.broken, logs: real(logs).slice(0, 3), afterReload }
  await context.close()
}
await run('S1 apod cached 5 h + neo cached 50 min, ISS live', { apod: { ageMs: 5 * H, data: apodData }, ['neo:' + neoData.date]: { ageMs: 50 * 60e3, data: neoData } })

const neoKey = 'neo:' + neoData.date
await run('S2 only APOD cached (5 h), NEO live', { apod: { ageMs: 5 * H, data: apodData } })
await run('S3 apod cached but its image is gone (404)', { apod: { ageMs: 1 * H, data: apodData } }, { h: { img: (r) => r.fulfill({ status: 404, body: 'nf' }) } })
await run('S4 apod cached older than 6 h TTL is ignored', { apod: { ageMs: 7 * H, data: apodData } })
await run('S5 failure markers (429 one minute ago): no request, reason shown at first paint', { 'apod:fail': { ageMs: 60e3, data: 'rate-limited' }, 'neo:fail': { ageMs: 60e3, data: 'rate-limited' } })
await run('S6 failure markers older than 2 min are ignored', { 'apod:fail': { ageMs: 3 * 60e3, data: 'rate-limited' }, 'neo:fail': { ageMs: 3 * 60e3, data: 'rate-limited' } })
await run('S7 corrupt / wrong-shape cache entries', { apod: '{not json', [neoKey]: { ageMs: 1000, data: 5 } })
await run('S8 apod cache entry missing fields', { apod: { ageMs: 1000, data: { title: 'x' } } })
await run('S9 sessionStorage throws SecurityError on access', {}, { extraInit: () => { Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('denied', 'SecurityError') } }) } })
await run('S10 sessionStorage.setItem throws QuotaExceededError', {}, { extraInit: () => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError') } } })
// the real failure-marker round trip: 429 -> reload within 2 min does not re-request
await run('S11 round trip: APOD+NEO 429, then reload', {}, { h: { apod: (r) => json(r, { error: { code: 'OVER_RATE_LIMIT' } }, 429), neo: (r) => json(r, { error: { code: 'OVER_RATE_LIMIT' } }, 429) }, reload: true })
// round trip: success, then reload: cached
await run('S12 round trip: all ok, then reload (cache hit)', {}, { reload: true })
console.log(JSON.stringify(out, null, 1))
await b.close()
