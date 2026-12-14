import { chromium, mkPage, real, json, text, sleep, ISS_WTIA } from './lib.mjs'
const b = await chromium.launch()
const T0 = { v: 0 }
function mk(downFrom, upAgain) {
  const state = { t0: Date.now() }
  const ok = (r) => json(r, { ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000) })
  const okNotify = (r) => json(r, { timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: '-153.1', latitude: '-16.6' }, message: 'success' })
  const isDown = () => { const dt = (Date.now() - state.t0) / 1000; return dt >= downFrom && (upAgain === null || dt < upAgain) }
  return { state, iss: (r) => (isDown() ? text(r, 'bad gateway', 502) : ok(r)), notify: (r) => (isDown() ? text(r, 'bad gateway', 502) : okNotify(r)) }
}
const out = {}
for (const [label, downFrom, upAgain, total] of [['ISS outage from t=12 s, recovers at t=75 s', 12, 75, 125]]) {
  const m = mk(downFrom, upAgain)
  const { page, context, logs, counts } = await mkPage(b, { h: { iss: m.iss, notify: m.notify } })
  m.state.t0 = Date.now()
  await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
  const rows = []
  const start = Date.now()
  let last = ''
  while ((Date.now() - start) / 1000 < total) {
    const r = await page.evaluate(() => {
      const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
      const dot = document.querySelector('button[aria-label^="Data status"]')
      return {
        dot: dot.getAttribute('aria-label').replace('Data status: ', '').replace('. Show sources', ''),
        cls: dot.querySelector('span[aria-hidden]').className.match(/bg-(live|partial|idle)/)?.[1],
        issProv: t(document.querySelector('article[aria-labelledby="iss-label"] .micro.inline-flex')),
        issCopy: t(document.querySelector('article[aria-labelledby="iss-label"] p.max-w-\\[32ch\\]')).slice(0, 28),
        lat: t(document.querySelector('article[aria-labelledby="iss-label"] .tnum')),
      }
    })
    const key = `${r.dot}|${r.cls}|${r.issProv}|${r.issCopy}`
    if (key !== last) { rows.push({ t: Number(((Date.now() - start) / 1000).toFixed(1)), ...r, backendDown: (Date.now() - m.state.t0) / 1000 >= downFrom && (Date.now() - m.state.t0) / 1000 < upAgain }); last = key }
    await sleep(500)
  }
  out[label] = { transitions: rows, counts: { iss: counts.iss, notify: counts.notify }, logs: real(logs) }
  await context.close()
}
console.log(JSON.stringify(out, null, 1))
await b.close()
