import { chromium, newPage } from './harness.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
const sampler = `
window.__s = { t: [], op: [], y: [] }; window.__run = true;
const cs = [...document.querySelectorAll('.callout')];
const tick = (t) => { if (!window.__run) return; window.__s.t.push(Math.round(t)); window.__s.op.push(cs.map(c => +getComputedStyle(c).opacity)); window.__s.y.push(Math.round(scrollY)); requestAnimationFrame(tick) };
requestAnimationFrame(tick);`
async function swipe(cdp, page, dist, durMs) {
  // finger moves UP by dist over durMs with 8ms touchmove steps, then lifts (compositor applies fling from release velocity)
  const x = 195, y0 = 700
  const steps = Math.max(4, Math.round(durMs / 8))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] })
  for (let i = 1; i <= steps; i++) {
    const f = i / steps
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - dist * f }] })
    await page.waitForTimeout(durMs / steps)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
const profiles = [
  ['slow drag 300px over 600ms (500px/s, little fling)', 300, 600],
  ['normal swipe 400px over 220ms (~1800px/s)', 400, 220],
  ['quick flick 300px over 90ms (~3300px/s)', 300, 90],
]
for (const [label, dist, dur] of profiles) {
  const { context, page } = await newPage(browser, { width: 390, height: 844, theme: 'dark', scenario: 'ok', touch: true })
  await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  const cdp = await context.newCDPSession(page)
  await page.evaluate(sampler)
  const log = []
  let n = 0
  const teleTop = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
  while (n < 30) {
    const before = await page.evaluate(() => scrollY)
    if (before >= teleTop - 100) break
    await swipe(cdp, page, dist, dur)
    await page.waitForTimeout(1100)
    const after = await page.evaluate(() => scrollY)
    n++
    log.push(after - before)
  }
  const s = await page.evaluate(() => (window.__run = false, window.__s))
  const dw = [0, 1, 2].map((k) => { let ms = 0; for (let i = 1; i < s.t.length; i++) if (s.op[i][k] >= 0.9) ms += s.t[i] - s.t[i - 1]; return Math.round(ms) })
  const mx = [0, 1, 2].map((k) => +Math.max(...s.op.map((o) => o[k])).toFixed(2))
  out[label] = { swipesToTelemetry: n, perSwipePx: log, msFullyVisible: dw, maxOpacity: mx }
  console.log(label, JSON.stringify(out[label]))
  await context.close()
}
writeFileSync('m2.json', JSON.stringify(out, null, 1))
await browser.close()
