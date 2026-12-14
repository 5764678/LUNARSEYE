import { chromium, newPage, PREVIEW, OUT, sleep, scrollToEl, pct, r1 } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
const grab = (page) => page.evaluate(() => { const Q = window.__qa; const st = Q.cv.frameStamps.slice(); const iv = []; for (let i = 1; i < st.length; i++) iv.push([st[i], st[i] - st[i - 1]]); Q.cv.frameStamps.length = 0; Q.cv.frameMs.length = 0; return iv })

// ---- A. theme toggle cost on the canvas (palette tween regenerates 7 sprites per frame for ~0.5 s)
for (const th of [1, 4]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const cdp = await context.newCDPSession(page)
  if (th > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: th })
  await scrollToEl(page, 'orbit', 0.5)
  await sleep(3000)
  await grab(page)
  const res = []
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => document.querySelector('[role="switch"]').click())
    await sleep(1600)
    res.push(await grab(page))
    await sleep(800)
    await grab(page)
  }
  const all = res.flat().map((x) => x[1])
  const steady = []
  out['theme_throttle' + th] = { toggles: 3, frames: all.length, p50: r1(pct(all, 0.5)), p95: r1(pct(all, 0.95)), max: r1(Math.max(...all)), over25: all.filter((x) => x > 25).length, over50: all.filter((x) => x > 50).length }
  console.log('theme toggle, throttle', th, JSON.stringify(out['theme_throttle' + th]))
  await context.close()
}

// ---- B. 5 s React re-render tick (ISS poll) -> frame hitches at 6x throttle, idle in hero
{
  const { context, page } = await newPage(browser, { width: 390, height: 844, dpr: 3, touch: true })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  await sleep(2000)
  await grab(page)
  await sleep(22000)
  const iv = await grab(page)
  const spikes = iv.filter((x) => x[1] > 25).map((x) => [Math.round(x[0]), r1(x[1])])
  const gaps = spikes.slice(1).map((s, i) => Math.round((s[0] - spikes[i][0]) / 100) / 10)
  out.idleHitches6x = { frames: iv.length, p50: r1(pct(iv.map((x) => x[1]), 0.5)), over25: spikes.length, spikes: spikes.slice(0, 12), gapsSec: gaps.slice(0, 12) }
  console.log('hero idle 22 s @6x phone dpr3', JSON.stringify(out.idleHitches6x))
  await context.close()
}

// ---- C. hidden tab via visibility override (headless cannot truly background a tab): chain 1 -> 0 -> 1, no draws while hidden
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  const hide = (v) => page.evaluate((hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')) }, v)
  const rate = async (ms) => { const a = await page.evaluate(() => window.__qa.snap()); await sleep(ms); const b = await page.evaluate(() => window.__qa.snap()); return { clearPerS: +((b.clear - a.clear) / (ms / 1000)).toFixed(1), pendingEngine: b.pendingEngine, requested: b.requested - a.requested, cancelled: b.cancelled - a.cancelled } }
  const vis = await rate(1000)
  await hide(true); await sleep(300)
  const hid = await rate(2000)
  await hide(false); await sleep(300)
  const back = await rate(1000)
  // rapid flip-flop must not create a second chain
  for (let i = 0; i < 20; i++) { await hide(true); await hide(false) }
  await sleep(500)
  const flip = await rate(1000)
  out.hiddenOverride = { visible: vis, hidden: hid, visibleAgain: back, afterTwentyFlips: flip }
  console.log('hidden override', JSON.stringify(out.hiddenOverride))
  await context.close()
}

// ---- D. velocity spring settle time after a hard scroll (how long the framer loop keeps running while idle)
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  await page.mouse.move(700, 450)
  for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 120); await sleep(16) }
  const t0 = Date.now()
  let lastActive = 0
  const series = []
  let prev = await page.evaluate(() => window.__qa.snap())
  for (let i = 0; i < 40; i++) {
    await sleep(250)
    const cur = await page.evaluate(() => window.__qa.snap())
    const nonEngine = (cur.fired - prev.fired) - (cur.clear - prev.clear)
    series.push(nonEngine)
    if (nonEngine > 2) lastActive = Date.now() - t0
    prev = cur
  }
  out.framerLoopSettle = { msUntilNonEngineRafQuiet: lastActive, perQuarterSecond: series.join(',') }
  console.log('framer loop after a 3000px flick (non-engine rAF per 250ms):', JSON.stringify(out.framerLoopSettle))
  await context.close()
}
writeFileSync(`${OUT}/t7.json`, JSON.stringify(out, null, 1))
await browser.close()
