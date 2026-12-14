import { chromium, newPage, PREVIEW, OUT, sleep, scrollToEl, pct, r1 } from './lib.mjs'
const browser = await chromium.launch()
const out = {}

// ---- A. resize storm at DPR 2 (heaviest allowed bitmap): is the bitmap repainted in the same task as the resize?
{
  const { context, page, logs } = await newPage(browser, { width: 1440, height: 900, dpr: 2 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  await page.evaluate(() => { window.__qa.cv.widthSets.length = 0 })
  const sizes = []
  for (let i = 0; i < 40; i++) {
    const w = 900 + ((i * 97) % 700), h = 560 + ((i * 61) % 340)
    sizes.push([w, h])
    await page.setViewportSize({ width: w, height: h })
    await sleep(i % 4 === 0 ? 30 : 8)
  }
  await sleep(700)
  const r = await page.evaluate(() => {
    const c = document.querySelector('canvas.scene-canvas')
    const b = c.getBoundingClientRect()
    const sets = window.__qa.cv.widthSets
    return {
      sets: sets.length,
      blankAfterSet: sets.filter((s) => !(s.alphaAfterMicrotask > 0)).length,
      errs: sets.filter((s) => s.err).length,
      final: { css: [b.width, b.height], bmp: [c.width, c.height], dpr: devicePixelRatio },
      engine: window.__qa.snap(),
    }
  })
  out.storm = { ...r, expectedFinalBmp: [Math.round(r.final.css[0] * 2), Math.round(r.final.css[1] * 2)], logs: logs.filter((l) => !/ERR_INTERNET/.test(l)) }
  console.log('A storm', JSON.stringify(out.storm))
  await context.close()
}

// ---- B. cost of a resize (width set -> end of same callback), measured at DPR 1 and 2
for (const dpr of [1, 2]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, dpr })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1200)
  await page.evaluate(() => { window.__qa.cv.widthSets.length = 0 })
  for (let i = 0; i < 20; i++) { await page.setViewportSize({ width: 1000 + i * 21, height: 700 + i * 9 }); await sleep(60) }
  const d = await page.evaluate(() => window.__qa.cv.widthSets.map((s) => s.tMicro - s.t))
  out['resizeMs_dpr' + dpr] = { n: d.length, p50: r1(pct(d, 0.5)), p95: r1(pct(d, 0.95)), max: r1(Math.max(...d)) }
  console.log('B resize callback ms (width set -> microtask) dpr', dpr, JSON.stringify(out['resizeMs_dpr' + dpr]))
  await context.close()
}

// ---- C. resize while the canvas is paused (bento) then scroll back: no blank, bitmap right
{
  const { context, page } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1200)
  await scrollToEl(page, 'telemetry', 0.3)
  await sleep(800)
  const s0 = await page.evaluate(() => window.__qa.snap())
  await page.setViewportSize({ width: 1100, height: 700 })
  await sleep(300)
  const s1 = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); const b = c.getBoundingClientRect(); return { snap: window.__qa.snap(), bmp: [c.width, c.height], css: [b.width, b.height], last: window.__qa.cv.widthSets.at(-1) } })
  await scrollToEl(page, 'orbit', 0.4)
  await sleep(1200)
  const s2 = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); const ctx = c.getContext('2d'); const d = ctx.getImageData(0, 0, c.width, c.height).data; let a = 0; for (let i = 3; i < d.length; i += 4 * 53) a += d[i]; return { alphaSum: a, snap: window.__qa.snap() } })
  out.pausedResize = { drawsWhilePausedResize: s1.snap.clear - s0.clear, bmpAfter: s1.bmp, cssAfter: s1.css, repaintedAtSet: s1.last?.alphaAfterMicrotask > 0, alphaAfterScrollBack: s2.alphaSum, pendingEngineAfterScrollBack: s2.snap.pendingEngine }
  console.log('C paused resize', JSON.stringify(out.pausedResize))
  await context.close()
}

// ---- D. runtime DPR change (window dragged to another monitor / OS scaling): how long until the bitmap follows
for (const where of ['hero(active)', 'bento(paused)']) {
  const { context, page } = await newPage(browser, { width: 1366, height: 768, dpr: 1 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1200)
  if (where.startsWith('bento')) { await scrollToEl(page, 'telemetry', 0.3); await sleep(800) }
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 2, mobile: false })
  const t0 = Date.now()
  let lag = null
  for (let i = 0; i < 80; i++) {
    const w = await page.evaluate(() => ({ b: document.querySelector('canvas.scene-canvas').width, d: devicePixelRatio }))
    if (w.b >= 2732) { lag = Date.now() - t0; break }
    await sleep(100)
  }
  let extra = null
  if (where.startsWith('bento') && lag === null) {
    await scrollToEl(page, 'orbit', 0.4)
    const t1 = Date.now()
    for (let i = 0; i < 80; i++) { const b = await page.evaluate(() => document.querySelector('canvas.scene-canvas').width); if (b >= 2732) { extra = Date.now() - t1; break } await sleep(100) }
  }
  out['dprChange_' + where] = { msUntilBitmapUpdated: lag, afterScrollBackMs: extra }
  console.log('D runtime DPR 1->2', where, JSON.stringify(out['dprChange_' + where]))
  await context.close()
}
import { writeFileSync } from 'node:fs'
writeFileSync(`${OUT}/t2.json`, JSON.stringify(out, null, 1))
await browser.close()
