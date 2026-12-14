import { readFileSync } from 'node:fs'
import { chromium, mkPage, snap, gotoTele, real, json, text, sleep, APOD_OK, NEO_REAL, ISS_WTIA, CORS, handlers, BASE, D } from './lib.mjs'

const DELAY = 900
const d = (fn, ms = DELAY) => async (route, req, n) => { await sleep(ms); return fn(route, req, n) }
const never = () => new Promise(() => {}) // route never answered
const img = (f) => async (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: readFileSync(`${D}/${f}`) })
const apodWith = (patch) => d((route) => json(route, { ...APOD_OK, ...patch }))
const neoDoc = (items, count = items.length, day = '2026-12-14') => ({ element_count: count, near_earth_objects: { [day]: items } })
const neoItem = (o = {}) => ({
  id: '1', name: o.name ?? '(2020 QA1)', nasa_jpl_url: 'https://ssd.jpl.nasa.gov/x', is_potentially_hazardous_asteroid: o.haz ?? false,
  estimated_diameter: { meters: { estimated_diameter_min: o.dmin ?? 10.5, estimated_diameter_max: o.dmax ?? 23.4 } },
  close_approach_data: [{ close_approach_date_full: o.when ?? '2026-Dec-14 05:07', relative_velocity: { kilometers_per_second: o.v ?? '10.60' }, miss_distance: { lunar: o.ld ?? '140.64', kilometers: o.km ?? '54089451.9' } }],
})
const issBody = (patch) => ({ ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000), ...patch })
const issDown = (route) => route.abort('connectionrefused')

export const SCENARIOS = [
  { id: 'base', note: 'all mocks OK (not delayed)', h: {} },
  { id: 'base-delayed', note: 'all mocks OK, every API delayed 900 ms so pre/final snapshots bracket the first data arrival', h: { apod: d((r) => json(r, APOD_OK)), neo: d((r) => json(r, NEO_REAL)), iss: d((r) => json(r, { ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000) })), notify: d((r) => json(r, { timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: '-153.1190', latitude: '-16.5976' }, message: 'success' })) } },
  { id: 'real-short-title', note: 'delayed, realistic short APOD title (24 chars)', h: { apod: apodWith({ title: 'The Pillars of Creation' }), neo: d((r) => json(r, NEO_REAL)), iss: d((r) => json(r, { ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000) })), notify: d((r) => json(r, { timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: '-153.1190', latitude: '-16.5976' }, message: 'success' })) } },

  // ---------------- APOD
  { id: 'apod-429-json', h: { apod: d((r) => json(r, readFileSync('/tmp/claude-0/s/394161030896/scratchpad/showcase/samples/rate-limit-429.sample.json', 'utf8').replace(/"_note"[^\n]*\n/, ''), 429)) } },
  { id: 'apod-429-nocors', note: 'real gateways sometimes omit CORS on errors', h: { apod: d((r) => r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":{"code":"OVER_RATE_LIMIT"}}' })) } },
  { id: 'apod-429-html', h: { apod: d((r) => text(r, '<html><body>Too Many Requests</body></html>', 429, 'text/html')) } },
  { id: 'apod-503-text', h: { apod: d((r) => text(r, 'upstream connect error or disconnect/reset before headers. reset reason: connection termination', 503)) } },
  { id: 'apod-503-nocors', h: { apod: d((r) => r.fulfill({ status: 503, contentType: 'text/plain', body: 'Service Unavailable' })) } },
  { id: 'apod-404-json', h: { apod: d((r) => json(r, { code: 404, msg: 'No data available for date: 2026-12-14', service_version: 'v1' }, 404)) } },
  { id: 'apod-404-html', h: { apod: d((r) => text(r, '<!doctype html><title>404</title>', 404, 'text/html')) } },
  { id: 'apod-malformed', note: '200 + json content-type, truncated body', h: { apod: d((r) => json(r, '{"title": "Half a nebu', 200)) } },
  { id: 'apod-html-200', note: '200 + text/html (captive portal style)', h: { apod: d((r) => text(r, '<html>Welcome to the hotel wifi</html>', 200, 'text/html')) } },
  { id: 'apod-empty-200', h: { apod: d((r) => json(r, '', 200)) } },
  { id: 'apod-array', h: { apod: d((r) => json(r, '[]')) } },
  { id: 'apod-null', h: { apod: d((r) => json(r, 'null')) } },
  { id: 'apod-emptyobj', h: { apod: d((r) => json(r, '{}')) } },
  { id: 'apod-no-explanation', h: { apod: apodWith({ explanation: undefined }) } },
  { id: 'apod-bad-date', h: { apod: apodWith({ date: 'Dec 14' }) } },
  { id: 'apod-video-nothumb', h: { apod: d((r) => json(r, { date: '2026-12-14', explanation: 'A video entry.', media_type: 'video', title: 'Video Entry', url: 'https://www.youtube.com/embed/X' })) } },
  { id: 'apod-video-thumb', h: { apod: d((r) => json(r, { date: '2026-12-14', explanation: 'A video entry.', media_type: 'video', title: 'Video Entry', url: 'https://www.youtube.com/embed/X', thumbnail_url: 'https://img.youtube.com/vi/X/0.jpg' })) } },
  { id: 'apod-video-thumb-404', h: { apod: d((r) => json(r, { date: '2026-12-14', explanation: 'A video entry.', media_type: 'video', title: 'Video Entry', url: 'https://www.youtube.com/embed/X', thumbnail_url: 'https://img.youtube.com/vi/X/0.jpg' })), img: (r) => r.fulfill({ status: 404, body: 'nf' }) } },
  { id: 'apod-other-media', h: { apod: apodWith({ media_type: 'other', url: 'https://apod.nasa.gov/apod/ap261214.html' }) } },
  { id: 'apod-url-http', note: 'media url is http://', h: { apod: apodWith({ url: 'http://apod.nasa.gov/apod/image/2612/x.jpg' }) } },
  { id: 'apod-url-js', h: { apod: apodWith({ url: 'javascript:alert(1)' }) } },
  { id: 'apod-url-data', h: { apod: apodWith({ url: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' }) } },
  { id: 'apod-img-404', h: { apod: d((r) => json(r, APOD_OK)), img: (r) => r.fulfill({ status: 404, body: 'nf' }) } },
  { id: 'apod-img-html200', note: 'image URL answers 200 text/html', h: { img: (r) => text(r, '<html>nope</html>', 200, 'text/html') } },
  { id: 'apod-img-empty', h: { img: (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: '' }) } },
  { id: 'apod-img-corrupt', h: { img: (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from('not a jpeg at all') }) } },
  { id: 'apod-img-slow4s', settle: 7000, h: { img: async (r) => { await sleep(4000); return handlers.img(r) } } },
  { id: 'apod-img-slow12s', note: 'image slower than the 10 s decode timeout', settle: 14000, h: { img: async (r) => { await sleep(12000); return handlers.img(r) } } },
  { id: 'apod-img-wide', h: { img: img('img-wide.jpg') } },
  { id: 'apod-img-tall', h: { img: img('img-tall.jpg') } },
  { id: 'apod-img-tiny', h: { img: img('img-tiny.jpg') } },
  { id: 'apod-timeout', note: 'api never answers (8 s timeout)', settle: 10500, h: { apod: never } },
  { id: 'apod-offline', h: { apod: d((r) => r.abort('internetdisconnected')) } },
  { id: 'apod-longtext', h: { apod: apodWith({ title: 'A Very Long Astronomy Picture Title '.repeat(8), copyright: 'Someone With\nA Newline\nIn Copyright '.repeat(4), explanation: 'Lorem ipsum dolor sit amet '.repeat(120) }) } },
  { id: 'apod-real-long', note: 'realistic long APOD title (80 chars) + long credit', h: { apod: apodWith({ title: 'Perseids Over the Ancient Bristlecone Pines of the White Mountains of California', copyright: 'Dr. Alexandra Featherstonehaugh-Montgomery & Partners' }) } },
  { id: 'apod-html-title', h: { apod: apodWith({ title: '<img src=x onerror=alert(1)> & <b>bold</b>', explanation: '<script>alert(1)</script> text' }) } },
  { id: 'apod-unicode', h: { apod: apodWith({ title: 'Ηλιος ☉ 日食 🌑 — طيف', copyright: 'Zoë Ñandú' }) } },

  // ---------------- NeoWs
  { id: 'neo-429', h: { neo: d((r) => json(r, { error: { code: 'OVER_RATE_LIMIT', message: 'x' } }, 429)) } },
  { id: 'neo-503-text', h: { neo: d((r) => text(r, 'upstream connect error', 503)) } },
  { id: 'neo-404', h: { neo: d((r) => json(r, { code: 404, http_error: 'NOT_FOUND', error_message: 'x' }, 404)) } },
  { id: 'neo-malformed', h: { neo: d((r) => json(r, '{"element_count": 3, "near_earth_obj')) } },
  { id: 'neo-emptyobj', h: { neo: d((r) => json(r, '{}')) } },
  { id: 'neo-html-200', h: { neo: d((r) => text(r, '<html></html>', 200, 'text/html')) } },
  { id: 'neo-timeout', settle: 10500, h: { neo: never } },
  { id: 'neo-offline', h: { neo: d((r) => r.abort('internetdisconnected')) } },
  { id: 'neo-count1', h: { neo: d((r) => json(r, neoDoc([neoItem()]))) } },
  { id: 'neo-count0', h: { neo: d((r) => json(r, neoDoc([], 0))) } },
  { id: 'neo-count-mismatch', note: 'element_count 5, no parsable items', h: { neo: d((r) => json(r, neoDoc([{ id: 'x', name: 'bad' }], 5))) } },
  { id: 'neo-count12345', h: { neo: d((r) => json(r, neoDoc([neoItem()], 12345))) } },
  { id: 'neo-big-numbers', note: 'LD 4,500.2 / km 1.7e9 / 123.45 km/s', h: { neo: d((r) => json(r, neoDoc([neoItem({ ld: '4500.234', km: '1730000000', v: '123.45678' })]))) } },
  { id: 'neo-tiny-numbers', h: { neo: d((r) => json(r, neoDoc([neoItem({ ld: '0.0123', km: '4700', v: '0.4' })]))) } },
  { id: 'neo-long-name', h: { neo: d((r) => json(r, neoDoc([neoItem({ name: '(2026 XX Extremely Long Provisional Designation Name 123456789)' })]))) } },
  { id: 'neo-hazardous', h: { neo: d((r) => json(r, neoDoc([neoItem({ haz: true })]))) } },
  { id: 'neo-nan', note: 'lunar = "abc"', h: { neo: d((r) => json(r, neoDoc([neoItem({ ld: 'abc' })], 1))) } },
  { id: 'neo-no-diameter', h: { neo: d((r) => json(r, neoDoc([{ ...neoItem(), estimated_diameter: undefined }]))) } },
  { id: 'neo-no-approach-time', h: { neo: d((r) => json(r, neoDoc([neoItem({ when: undefined })]))) } },

  // ---------------- ISS (page is on http: so open-notify is tried first)
  { id: 'iss-wtia-429', note: 'notify ok', h: { iss: (r) => json(r, { error: 'rate limit' }, 429) } },
  { id: 'iss-both-down', h: { iss: issDown, notify: issDown } },
  { id: 'iss-both-503', h: { iss: (r) => text(r, 'bad gateway', 503), notify: (r) => text(r, 'bad gateway', 503) } },
  { id: 'iss-both-404', h: { iss: (r) => json(r, { error: 'nf' }, 404), notify: (r) => json(r, { error: 'nf' }, 404) } },
  { id: 'iss-both-malformed', h: { iss: (r) => json(r, '{"latitude": 1,'), notify: (r) => json(r, '{"iss_posi') } },
  { id: 'iss-notify-down-wtia-ok', h: { notify: issDown } },
  { id: 'iss-notify-nocors', note: 'open-notify answers w/o CORS header', h: { notify: (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: '1.0', latitude: '2.0' }, message: 'success' }) }) } },
  { id: 'iss-wtia-live-only', note: 'notify down; wheretheiss answers (the https-origin path)', h: { notify: issDown } },
  { id: 'iss-lat-range', h: { notify: issDown, iss: (r) => json(r, issBody({ latitude: 123 })) } },
  { id: 'iss-lat-string', h: { notify: issDown, iss: (r) => json(r, issBody({ latitude: '-22.5', longitude: '10.25' })) } },
  { id: 'iss-vel-units', note: 'velocity in km/s instead of km/h', h: { notify: issDown, iss: (r) => json(r, issBody({ velocity: 7.66 })) } },
  { id: 'iss-alt-null', h: { notify: issDown, iss: (r) => json(r, issBody({ altitude: null, velocity: null })) } },
  { id: 'iss-ts-old', note: 'timestamp one hour old (feed frozen)', h: { notify: issDown, iss: (r) => json(r, issBody({ timestamp: Math.floor(Date.now() / 1000) - 3600 })) } },
  { id: 'iss-timeout', note: 'both hang', settle: 12000, h: { iss: never, notify: never } },
  { id: 'iss-offline', h: { iss: issDown, notify: issDown } },
]

const only = process.argv[2] ? new RegExp(process.argv[2]) : null
const conc = Number(process.env.CONC ?? 3)
const [VW, VH] = (process.env.VP ?? '1366x768').split('x').map(Number)

async function run(browser, sc, opts = {}) {
  const { width = 1366, height = 768 } = opts
  const { context, page, logs, counts, failed } = await mkPage(browser, { width, height, h: sc.h })
  const t0 = Date.now()
  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForTimeout(250)
  await gotoTele(page, { settleMs: 200 })
  const pre = await snap(page, { openPopover: false })
  await page.waitForTimeout((sc.settle ?? 3500))
  const fin = await snap(page, { openPopover: true })
  // scroll through telemetry to catch late shifts and fade-ins
  await page.evaluate(() => window.scrollBy({ top: 600, behavior: 'instant' }))
  await page.waitForTimeout(500)
  const fin2 = await page.evaluate(() => Number(window.__cls.toFixed(5)))
  const dRect = {}
  for (const k of ['apod', 'neo', 'iss', 'rover']) {
    const a = pre.rects[k], b = fin.rects[k]
    if (a && b && (a.w !== b.w || a.h !== b.h || a.x !== b.x || a.y !== b.y)) dRect[k] = { pre: a, fin: b }
  }
  for (const k of ['telemetryH', 'missionsH', 'footerH', 'doc']) if (pre.rects[k] !== fin.rects[k]) dRect[k] = { pre: pre.rects[k], fin: fin.rects[k] }
  const out = {
    id: sc.id, vp: `${width}x${height}`, note: sc.note ?? '',
    dot: `${fin.dotText} [${fin.dotClass?.match(/bg-(live|partial|idle)/)?.[1]}${fin.dotClass?.includes('pulse') ? '+pulse' : ''}]`,
    srEqualsDot: fin.srStatus === `Data status: ${fin.dotText}`,
    prov: `${fin.prov['apod-title']} | ${fin.prov['neo-label']} | ${fin.prov['iss-label']}`,
    apodTitle: fin.apodTitle.slice(0, 60), apodBadge: fin.apodBadge, apodNote: fin.apodNote,
    apodImgs: fin.apodImgs.map((i) => `${i.src.slice(-26)}:op${Number(i.op).toFixed(2)}:nw${i.nw}`).join(' ; '),
    neo: fin.neoText.replace('Near-Earth objects', '').slice(0, 230),
    iss: fin.issText.slice(0, 200),
    popover: fin.popover,
    broken: fin.broken, cls: fin.cls, clsAfterScroll: fin2, shifts: fin.shifts,
    rectDelta: dRect, overflowX: fin.rects.sw > fin.rects.cw,
    counts: { apod: counts.apod, neo: counts.neo, iss: counts.iss, notify: counts.notify, img: counts.img, other: counts.other.length },
    logs: real(logs).slice(0, 4), netLogs: logs.length - real(logs).length, failed: failed.length,
    ms: Date.now() - t0,
  }
  await context.close()
  return out
}

export async function runAll(list, opts) {
  const browser = await chromium.launch()
  const results = []
  let i = 0
  await Promise.all(Array.from({ length: conc }, async () => {
    while (i < list.length) {
      const sc = list[i++]
      try { results.push(await run(browser, sc, opts)) } catch (e) { results.push({ id: sc.id, error: String(e).slice(0, 200) }) }
    }
  }))
  await browser.close()
  results.sort((a, b) => list.findIndex((s) => s.id === a.id) - list.findIndex((s) => s.id === b.id))
  return results
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = SCENARIOS.filter((s) => !only || only.test(s.id))
  const res = await runAll(list, { width: VW, height: VH })
  const file = process.env.OUT ?? `${D}/scenarios.json`
  const { writeFileSync } = await import('node:fs')
  writeFileSync(file, JSON.stringify(res, null, 1))
  for (const r of res) console.log(JSON.stringify(r))
}
