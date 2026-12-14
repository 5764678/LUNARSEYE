// Desktop: spring lag, stage dwell during real wheel input, nav jumps, frame pacing
import { chromium, newPage } from './harness.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
const mk = async () => {
  const r = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
  await r.page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
  await r.page.waitForTimeout(1800)
  return r
}
const sampler = `
window.__s = { t: [], op: [], y: [] };
window.__run = true;
const cs = [...document.querySelectorAll('.callout')];
const tick = (t) => { if (!window.__run) return; window.__s.t.push(Math.round(t)); window.__s.op.push(cs.map(c => +getComputedStyle(c).opacity)); window.__s.y.push(Math.round(scrollY)); requestAnimationFrame(tick) };
requestAnimationFrame(tick);`
const dwell = (s, th = 0.9) => {
  const res = [0, 0, 0]
  for (let i = 1; i < s.t.length; i++) for (let k = 0; k < 3; k++) if (s.op[i][k] >= th) res[k] += s.t[i] - s.t[i - 1]
  return res.map((v) => Math.round(v))
}
// A. spring lag: instant jump to stage-1 hold, time until callout 1 opacity >= 0.95 and until it stops changing
{
  const { page } = await mk()
  await page.evaluate(sampler)
  await page.evaluate(() => scrollTo({ top: 768 + 0.19 * 1536, behavior: 'instant' }))
  await page.waitForTimeout(3000)
  const s = await page.evaluate(() => (window.__run = false, window.__s))
  const t0 = s.t.find((_, i) => s.y[i] > 700) ?? s.t[0]
  const i95 = s.op.findIndex((o) => o[0] >= 0.95)
  let iStable = s.t.length - 1
  for (let i = s.t.length - 1; i > 0; i--) { if (Math.abs(s.op[i][0] - s.op[s.t.length - 1][0]) > 0.002) { iStable = i; break } }
  out.springLag = { jumpToOpacity95_ms: i95 < 0 ? null : Math.round(s.t[i95] - t0), settle_ms: Math.round(s.t[iStable] - t0) }
  console.log('A spring lag', JSON.stringify(out.springLag))
}
// B. dwell with realistic input
const profiles = {
  mouseWheelReading: { desc: '100px notch every 180ms, from hero top to telemetry', steps: Array.from({ length: 31 }, () => [100, 180]) },
  mouseWheelFast: { desc: '100px notch every 60ms (fast spin)', steps: Array.from({ length: 31 }, () => [100, 60]) },
  trackpadFlick: { desc: 'decaying 16ms wheel events, 120px start, 0.94 decay (~1900px total)', steps: (() => { const a = []; let d = 120; for (let i = 0; i < 120 && d > 1; i++) { a.push([d, 16]); d *= 0.94 } return a })() },
  trackpadFlickHard: { desc: 'decaying, 260px start, 0.95 decay (~5000px total)', steps: (() => { const a = []; let d = 260; for (let i = 0; i < 160 && d > 1; i++) { a.push([d, 16]); d *= 0.95 } return a })() },
}
out.dwell = {}
for (const [k, p] of Object.entries(profiles)) {
  const { page } = await mk()
  await page.evaluate(sampler)
  await page.mouse.move(683, 400)
  let total = 0
  for (const [d, wait] of p.steps) { await page.mouse.wheel(0, d); total += d; await page.waitForTimeout(wait) }
  await page.waitForTimeout(1500)
  const s = await page.evaluate(() => (window.__run = false, window.__s))
  const maxOp = [0, 1, 2].map((k2) => +Math.max(...s.op.map((o) => o[k2])).toFixed(2))
  out.dwell[k] = { desc: p.desc, totalPx: Math.round(total), finalY: s.y[s.y.length - 1], ms_opacity_ge_0_9: dwell(s, 0.9), ms_opacity_ge_0_5: dwell(s, 0.5), maxOpacity: maxOp }
  console.log('B', k, JSON.stringify(out.dwell[k]))
  await page.context().close()
}
// C. nav links: landing position + animation duration, from top and from the middle
{
  const { page } = await mk()
  out.nav = {}
  for (const [href, from] of [['#orbit', 0], ['#telemetry', 0], ['#missions', 0], ['#mission', 4000], ['#telemetry', 5400], ['#orbit', 5400]]) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), from)
    await page.waitForTimeout(1500)
    const t0 = Date.now()
    await page.evaluate((h) => document.querySelector(`header a[href="${h}"]`).click(), href)
    let last = -1, same = 0
    while (same < 6 && Date.now() - t0 < 6000) { const y = await page.evaluate(() => scrollY); same = y === last ? same + 1 : 0; last = y; await page.waitForTimeout(40) }
    const dur = Date.now() - t0 - 240
    await page.waitForTimeout(900)
    const r = await page.evaluate((h) => ({ y: Math.round(scrollY), secTop: Math.round(document.querySelector(h).getBoundingClientRect().top), ops: [...document.querySelectorAll('.callout')].map((c) => +(+getComputedStyle(c).opacity).toFixed(2)) }), href)
    out.nav[`${from}->${href}`] = { ...r, travelPx: Math.abs(r.y - from), ms: dur }
    console.log('C nav', `${from}->${href}`, JSON.stringify(out.nav[`${from}->${href}`]))
  }
  // active link state
  out.activeNavState = await page.evaluate(() => [...document.querySelectorAll('header nav a')].map((a) => ({ t: a.textContent, aria: a.getAttribute('aria-current'), color: getComputedStyle(a).color })))
  console.log('C active-state', JSON.stringify(out.activeNavState))
  await page.context().close()
}
// D. keyboard paging through the track: Space presses to cross
{
  const { page } = await mk()
  await page.keyboard.press('Space'); await page.waitForTimeout(900)
  const ys = []
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(900); ys.push(await page.evaluate(() => [Math.round(scrollY), ...[...document.querySelectorAll('.callout')].map((c) => +(+getComputedStyle(c).opacity).toFixed(2))])) }
  out.space = ys
  console.log('D space', JSON.stringify(ys))
  await page.context().close()
}
// E. frame pacing during a 6s mixed wheel scroll through whole page
{
  const { page } = await mk()
  await page.evaluate(() => { window.__f = []; window.__long = 0; let p = performance.now(); const t = (n) => { window.__f.push(n - p); p = n; if (window.__on) requestAnimationFrame(t) }; window.__on = true; requestAnimationFrame(t); try { new PerformanceObserver((l) => { window.__long += l.getEntries().length }).observe({ entryTypes: ['longtask'] }) } catch {} })
  await page.mouse.move(683, 400)
  for (let i = 0; i < 70; i++) { await page.mouse.wheel(0, 90); await page.waitForTimeout(30) }
  await page.waitForTimeout(500)
  for (let i = 0; i < 70; i++) { await page.mouse.wheel(0, 90); await page.waitForTimeout(30) }
  await page.waitForTimeout(500)
  const f = await page.evaluate(() => (window.__on = false, { f: window.__f.slice(5), long: window.__long }))
  const a = [...f.f].sort((x, y) => x - y)
  const q = (p) => +a[Math.floor(p * (a.length - 1))].toFixed(1)
  out.frames = { n: a.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), over20: a.filter((x) => x > 20).length, over34: a.filter((x) => x > 34).length, longtasks: f.long }
  console.log('E frames', JSON.stringify(out.frames))
  await page.context().close()
}
writeFileSync('d2.json', JSON.stringify(out, null, 1))
await browser.close()
