import { chromium, newPage, PREVIEW, DEV, OUT, sleep, scrollToEl } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
const engineListeners = () => {
  const q = window.__qa
  const rows = [...q.listeners.values()]
  return {
    total: rows.length,
    engine: rows.filter((r) => /engine\.ts|CanvasStage/.test(r.stack)).map((r) => `${r.target}:${r.type}`),
    byTarget: rows.reduce((m, r) => ((m[r.target + ':' + r.type] = (m[r.target + ':' + r.type] || 0) + 1), m), {}),
  }
}
const obsInfo = () => {
  const q = window.__qa
  return {
    live: { RO: q.obs.RO.size, IO: q.obs.IO.size, MO: q.obs.MO.size },
    createdDisconnected: q.obsCount,
    liveStacks: Object.fromEntries(['RO', 'IO', 'MO'].map((k) => [k, [...q.obs[k]].map((o) => o.__q.stack.slice(0, 140))])),
  }
}

for (const [label, url] of [['DEV (StrictMode double mount)', DEV], ['PROD', PREVIEW]]) {
  const { context, page, logs } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(2500)
  const rep = { label }
  rep.afterLoad = await page.evaluate(() => ({ snap: window.__qa.snap(), engineFnsKnown: window.__qa.raf.engineFns.size, lc: window.__qa.lc }))
  rep.afterLoadListeners = await page.evaluate(engineListeners)
  rep.afterLoadObs = await page.evaluate(obsInfo)

  // rate while visible
  const a = await page.evaluate(() => window.__qa.snap())
  await sleep(2000)
  const b = await page.evaluate(() => window.__qa.snap())
  rep.hero_clear_per_s = (b.clear - a.clear) / 2

  // scroll cycles: hero -> bento -> orbit -> missions -> footer -> hero, 6 times
  const cyc = []
  for (let i = 0; i < 6; i++) {
    for (const [id, f] of [['telemetry', 0.4], ['orbit', 0.5], ['missions', 0.3], ['telemetry', 0.5], ['mission', 0.1]]) {
      await scrollToEl(page, id, f)
      await sleep(350)
    }
    cyc.push(await page.evaluate(() => { const s = window.__qa.snap(); return { pendingEngine: s.pendingEngine, listeners: s.listeners, RO: s.RO, IO: s.IO, MO: s.MO } }))
  }
  rep.scrollCycles = cyc
  rep.afterCyclesLC = await page.evaluate(() => window.__qa.lc)

  if (url === DEV) {
    // unmount the React root and verify everything the engine created is gone
    const before = await page.evaluate(() => ({ snap: window.__qa.snap(), raf: window.__raf }))
    await page.evaluate(() => window.__orbital.unmount())
    await sleep(800)
    const c1 = await page.evaluate(() => window.__qa.snap())
    await sleep(1200)
    const c2 = await page.evaluate(() => window.__qa.snap())
    rep.unmount = {
      before,
      after: await page.evaluate(() => ({ snap: window.__qa.snap(), raf: window.__raf, canvases: document.querySelectorAll('canvas').length })),
      clearCallsInFollowing1p2s: c2.clear - c1.clear,
      rafFiredInFollowing1p2s: c2.fired - c1.fired,
      engineListenersLeft: await page.evaluate(engineListeners),
      obsLeft: await page.evaluate(obsInfo),
      lc: await page.evaluate(() => window.__qa.lc),
      leftoverListenersDetail: await page.evaluate(() => [...window.__qa.listeners.values()].map((r) => `${r.target}:${r.type} <- ${r.stack.slice(0, 110)}`)),
    }
  }
  rep.logs = logs.filter((l) => !/ERR_INTERNET|Failed to load resource|vite|HMR/i.test(l))
  out[label] = rep
  await context.close()
}
writeFileSync(`${OUT}/t3.json`, JSON.stringify(out, null, 1))
console.log(JSON.stringify(out, null, 1).slice(0, 9000))
await browser.close()
