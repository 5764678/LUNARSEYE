import { chromium, mkPage, real, json, sleep, handlers, DEV, APOD_OK, NEO_REAL, ISS_WTIA } from './lib.mjs'
const b = await chromium.launch()
const out = {}

async function once(label, { apodMs, neoMs, issMs, imgMs, unmountAt, watch }) {
  const hs = {
    apod: async (r) => { await sleep(apodMs); return json(r, APOD_OK) },
    neo: async (r) => { await sleep(neoMs); return json(r, NEO_REAL) },
    iss: async (r) => { await sleep(issMs); return json(r, { ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000) }) },
    notify: async (r) => { await sleep(issMs); return r.abort('connectionrefused') },
    img: async (r) => { await sleep(imgMs); return handlers.img(r) },
  }
  const { context, page, logs, counts, failed, reqLog } = await mkPage(b, { h: hs, base: DEV })
  const ev = []
  page.on('requestfinished', (r) => ev.push({ t: Date.now(), k: 'fin', u: r.url().replace(/\?.*/, '').slice(-45) }))
  page.on('requestfailed', (r) => ev.push({ t: Date.now(), k: 'fail', u: r.url().replace(/\?.*/, '').slice(-45), e: r.failure()?.errorText }))
  await page.goto(DEV, { waitUntil: 'load' })
  await page.waitForTimeout(unmountAt)
  const before = { ...counts, other: undefined }
  const tU = Date.now()
  await page.evaluate(() => window.__orbital.unmount())
  const afterDom = await page.evaluate(() => ({ rootEmpty: document.getElementById('root').childElementCount === 0, canvases: document.querySelectorAll('canvas').length }))
  await page.waitForTimeout(watch)
  const after = { ...counts, other: undefined }
  const stor = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('orbital:')))
  const post = ev.filter((e) => e.t >= tU).map((e) => `${e.k}${e.e ? ':' + e.e : ''} ${e.u} +${e.t - tU}ms`)
  const res = {
    label, reqBeforeUnmount: before, reqAfterWatch: after,
    newRequestsAfterUnmount: ['apod', 'neo', 'iss', 'notify', 'img'].map((k) => `${k}:${after[k] - before[k]}`).join(' '),
    afterDom, sessionStorageKeys: stor, eventsAfterUnmount: post, logs: real(logs).slice(0, 4), netLogs: logs.length - real(logs).length, pageErrors: logs.filter((l) => l.startsWith('pageerror')),
    totalAbortedInSession: ev.filter((e) => e.k === 'fail' && /ABORTED/.test(e.e ?? '')).length,
  }
  await context.close()
  return res
}

// A: everything in flight at unmount
out.A_inflight = await once('A: all five requests in flight at unmount (api 4 s, img 4 s)', { apodMs: 4000, neoMs: 4000, issMs: 4000, imgMs: 4000, unmountAt: 800, watch: 7000 })
// B: APOD json already back, image still downloading
out.B_imageInflight = await once('B: APOD json back at 0.2 s, image in flight (5 s) at unmount', { apodMs: 200, neoMs: 200, issMs: 200, imgMs: 5000, unmountAt: 1500, watch: 7000 })
// C: ISS polling must stop: ISS answering fast, unmount after 1 poll cycle, watch 14 s (>= 2 poll intervals)
out.C_issPolling = await once('C: ISS answering; unmount at 2 s, watch 14 s for further polls', { apodMs: 100, neoMs: 100, issMs: 100, imgMs: 100, unmountAt: 2000, watch: 14000 })
console.log(JSON.stringify(out, null, 1))
await b.close()
