import { chromium, newPage, PREVIEW, OUT, sleep, scrollToEl, pct, r1 } from './lib.mjs'
import { writeFileSync, appendFileSync } from 'node:fs'
const CAP3 = 'http://127.0.0.1:4932/'
const browser = await chromium.launch()
const results = []

async function measure(page, ms) {
  await page.evaluate(() => {
    const Q = window.__qa
    Q.cv.frameMs.length = 0
    Q.cv.frameStamps.length = 0
    Q.loaf = []
    if (!Q.loafObs) {
      Q.loafObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) Q.loaf.push({ d: e.duration, b: e.blockingDuration, rs: e.renderStart ? e.renderStart - e.startTime : 0, ss: e.styleAndLayoutStart ? e.styleAndLayoutStart - e.startTime : 0, sc: e.scripts.reduce((a, s) => a + s.duration, 0) }) })
      try { Q.loafObs.observe({ type: 'long-animation-frame', buffered: false }) } catch {}
    }
  })
  await sleep(ms)
  return page.evaluate(() => {
    const Q = window.__qa
    const st = Q.cv.frameStamps
    const iv = []
    for (let i = 1; i < st.length; i++) iv.push(st[i] - st[i - 1])
    return { cb: Q.cv.frameMs.slice(), iv, loaf: Q.loaf.slice(), frames: st.length }
  })
}
const summarize = (m, ms) => {
  const dropped = m.iv.filter((x) => x > 25).length
  const bad = m.iv.filter((x) => x > 50).length
  return {
    fps: r1((m.frames / ms) * 1000),
    cbP50: r1(pct(m.cb, 0.5)), cbP95: r1(pct(m.cb, 0.95)), cbMax: r1(Math.max(...m.cb, 0)),
    ivP50: r1(pct(m.iv, 0.5)), ivP95: r1(pct(m.iv, 0.95)), ivMax: r1(Math.max(...m.iv, 0)),
    over25: dropped, over50: bad, n: m.iv.length,
    loaf: m.loaf.length, loafMax: r1(Math.max(0, ...m.loaf.map((x) => x.d))), loafBlockMax: r1(Math.max(0, ...m.loaf.map((x) => x.b))),
  }
}

async function runConfig({ url, label, width, height, dpr, touch = false, throttle, states, storm = true, flush = false }) {
  const { context, page } = await newPage(browser, { width, height, dpr, touch })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(1500)
  await page.evaluate((f) => { window.__qa.forceFlush = f }, flush)
  const cdp = await context.newCDPSession(page)
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  const bmp = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); return c.width + 'x' + c.height })
  for (const [name, id, f] of states) {
    if (touch) { /* phone: same logic */ }
    await scrollToEl(page, id, f)
    await sleep(2500)
    const ms = 4000
    const m = await measure(page, ms)
    const r = { label: label + (flush ? ' [flush]' : ''), throttle: throttle + 'x', bmp, state: name, ...summarize(m, ms) }
    results.push(r)
    console.log(JSON.stringify(r))
  }
  if (storm) {
    // scroll storm: wheel through hero -> orbit -> bento like a fast trackpad/mouse flick
    await scrollToEl(page, 'mission', 0)
    await sleep(1500)
    await page.mouse.move(width / 2, height / 2)
    await page.evaluate(() => { const Q = window.__qa; Q.cv.frameMs.length = 0; Q.cv.frameStamps.length = 0; Q.loaf = []; if (!Q.loafObs) { Q.loafObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) Q.loaf.push({ d: e.duration, b: e.blockingDuration }) }); Q.loafObs.observe({ type: 'long-animation-frame' }) } })
    const t0 = Date.now()
    const docH = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
    let pos = 0, dir = 1
    while (Date.now() - t0 < 8000) {
      const step = (touch ? 45 : 60) * dir
      if (touch) await page.evaluate((s) => scrollBy({ top: s, behavior: 'instant' }), step)
      else await page.mouse.wheel(0, step)
      pos += step
      if (pos >= docH) dir = -1
      if (pos <= 0) dir = 1
      await sleep(16)
    }
    const m = await page.evaluate(() => { const Q = window.__qa; const st = Q.cv.frameStamps; const iv = []; for (let i = 1; i < st.length; i++) iv.push(st[i] - st[i - 1]); return { cb: Q.cv.frameMs.slice(), iv, loaf: Q.loaf.slice(), frames: st.length } })
    const dur = Date.now() - t0
    const r = { label: label + (flush ? ' [flush]' : ''), throttle: throttle + 'x', bmp, state: `scroll storm 0->bento (${Math.round(dur / 1000)}s)`, ...summarize(m, dur) }
    results.push(r)
    console.log(JSON.stringify(r))
  }
  await context.close()
}

const S = [['hero top', 'mission', 0], ['orbit 50% (stage 2)', 'orbit', 0.5], ['missions 40%', 'missions', 0.4]]
const plan = JSON.parse(process.argv[2] || '[]')
for (const p of plan) {
  await runConfig({ ...p, url: p.url === 'cap3' ? CAP3 : PREVIEW, states: S })
}
appendFileSync(`${OUT}/t5-results.jsonl`, results.map((r) => JSON.stringify(r)).join('\n') + '\n')
await browser.close()
