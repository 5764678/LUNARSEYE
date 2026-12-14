import { chromium, newPage, PREVIEW, OUT, sleep, scrollToEl } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
const rate = async (page, ms = 1200) => {
  const a = await page.evaluate(() => window.__qa.snap())
  await sleep(ms)
  const b = await page.evaluate(() => window.__qa.snap())
  const s = ms / 1000
  return { clear: +((b.clear - a.clear) / s).toFixed(1), stroke: +((b.stroke - a.stroke) / s).toFixed(0), draw: +((b.draw - a.draw) / s).toFixed(0), rafAll: +((b.fired - a.fired) / s).toFixed(1), pendingEngine: b.pendingEngine }
}

// ---- A. dense scroll sweep: engine running vs canvas actually visible (transparent zones on screen)
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const geo = await page.evaluate(() => {
    const r = (id) => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return [Math.round(b.top + scrollY), Math.round(b.bottom + scrollY)] }
    const footer = document.querySelector('footer').getBoundingClientRect()
    return { mission: r('mission'), orbit: r('orbit'), telemetry: r('telemetry'), missions: r('missions'), footer: [Math.round(footer.top + scrollY), Math.round(footer.bottom + scrollY)], docH: document.documentElement.scrollHeight, vh: innerHeight }
  })
  out.geometry = geo
  console.log('geometry', JSON.stringify(geo))
  const bg = await page.evaluate(() => ['mission', 'orbit', 'telemetry', 'missions'].map((id) => [id, getComputedStyle(document.getElementById(id)).backgroundColor]).concat([['footer', getComputedStyle(document.querySelector('footer')).backgroundColor]]))
  out.bg = bg
  console.log('backgrounds', JSON.stringify(bg))
  const rows = []
  const max = geo.docH - geo.vh
  for (let y = 0; y <= max; y += 120) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y)
    await sleep(380)
    const a = await page.evaluate(() => window.__qa.snap())
    await sleep(260)
    const b = await page.evaluate(() => window.__qa.snap())
    const vis = await page.evaluate(() => {
      // fraction of the viewport NOT covered by the opaque bento sheet / footer (i.e. where the fixed canvas shows through)
      const vh = innerHeight
      const covered = []
      for (const el of [document.getElementById('telemetry'), document.querySelector('footer')]) {
        const bb = el.getBoundingClientRect()
        const t = Math.max(0, bb.top), btm = Math.min(vh, bb.bottom)
        if (btm > t) covered.push([t, btm])
      }
      covered.sort((p, q) => p[0] - q[0])
      let c = 0, end = 0
      for (const [t, btm] of covered) { const s = Math.max(t, end); if (btm > s) { c += btm - s; end = btm } }
      return +((vh - c) / vh).toFixed(3)
    })
    rows.push({ y, running: b.clear - a.clear > 3, canvasShowFrac: vis })
  }
  const waste = rows.filter((r) => r.running && r.canvasShowFrac === 0)
  const frozenVisible = rows.filter((r) => !r.running && r.canvasShowFrac > 0)
  out.sweep = { samples: rows.length, runningWhileFullyCovered: waste.map((r) => r.y), pausedWhileCanvasVisible: frozenVisible.map((r) => [r.y, r.canvasShowFrac]) }
  console.log('sweep samples', rows.length, 'running while fully covered at y=', JSON.stringify(waste.map((r) => r.y)), '| paused while canvas visible at y=', JSON.stringify(frozenVisible))
  writeFileSync(`${OUT}/t4-sweep.json`, JSON.stringify(rows))
  await context.close()
}

// ---- B. named states: draw rate
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const states = [['hero top', 'mission', 0], ['orbit 15%', 'orbit', 0.15], ['orbit 50%', 'orbit', 0.5], ['orbit 85%', 'orbit', 0.85], ['bento 30%', 'telemetry', 0.3], ['bento 80%', 'telemetry', 0.8], ['missions 30%', 'missions', 0.3], ['footer', 'footer', 0.5]]
  out.states = {}
  for (const [name, id, f] of states) {
    if (id === 'footer') await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    else await scrollToEl(page, id, f)
    await sleep(2200)
    out.states[name] = await rate(page)
    console.log('state', name.padEnd(13), JSON.stringify(out.states[name]))
  }
  // ---- C. hidden tab (real visibility change via a second tab in the same window)
  await scrollToEl(page, 'orbit', 0.5)
  await sleep(1500)
  const vis0 = await rate(page, 1000)
  const p2 = await context.newPage()
  await p2.goto('about:blank')
  await p2.bringToFront()
  await sleep(600)
  const state = await page.evaluate(() => ({ hidden: document.hidden, vs: document.visibilityState }))
  const hiddenRate = await rate(page, 1500)
  await page.bringToFront()
  await sleep(800)
  const back = await rate(page, 1000)
  out.hiddenTab = { before: vis0, state, whileHidden: hiddenRate, after: back }
  console.log('hidden tab', JSON.stringify(out.hiddenTab))
  await p2.close()
  await context.close()
}

// ---- D. reduced motion: no loop at all, still frame only
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900, reduced: true })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const hero = await rate(page)
  await scrollToEl(page, 'orbit', 0.5); await sleep(1500)
  const orbit = await rate(page)
  out.reduced = { hero, orbit }
  console.log('reduced motion', JSON.stringify(out.reduced))
  await context.close()
}
writeFileSync(`${OUT}/t4.json`, JSON.stringify(out, null, 1))
await browser.close()
