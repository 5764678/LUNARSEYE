// Desktop 1366x768: first impression filmstrip + scroll geometry (how far is everything, how long are the stages)
import { chromium, newPage, settle } from './harness.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/ux/shots'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const { context, page, logs } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
const t0 = Date.now()
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'commit' })
const film = []
for (const ms of [120, 400, 900, 2000]) {
  await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)))
  await page.screenshot({ path: `${OUT}/d-first-${ms}.png` })
  film.push(ms)
}
const geo = await page.evaluate(() => {
  const vh = innerHeight
  const top = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY)
  const h = (id) => Math.round(document.getElementById(id).getBoundingClientRect().height)
  const doc = document.documentElement.scrollHeight
  const paint = performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)])
  const nav = performance.getEntriesByType('navigation')[0]
  return { vh, doc, hero: h('mission'), orbitTop: top('orbit'), orbitH: h('orbit'), teleTop: top('telemetry'), teleH: h('telemetry'), missTop: top('missions'), missH: h('missions'), footer: Math.round(document.querySelector('footer').getBoundingClientRect().height), paint, dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) }
})
console.log(JSON.stringify(geo))
const span = geo.orbitH - geo.vh
const W = [[0.04, 0.12, 0.26, 0.34], [0.38, 0.46, 0.6, 0.68], [0.72, 0.8, 0.94, 0.98]]
const px = (p) => Math.round(geo.orbitTop + p * span)
const notch = 100
console.log('track travel px', span, 'notches(100px) hero->telemetry', Math.round(geo.teleTop / notch), 'viewports to telemetry', (geo.teleTop / geo.vh).toFixed(2))
console.log('first callout starts being visible at scrollY', px(W[0][0]), ' = notches', (px(W[0][0]) / notch).toFixed(1), '; fully in', px(W[0][1]), '; blank-ish scroll before text', px(W[0][0]) )
W.forEach((w, i) => console.log(`stage${i + 1}: fadein ${Math.round((w[1] - w[0]) * span)}px, hold(full opacity) ${Math.round((w[2] - w[1]) * span)}px = ${((w[2] - w[1]) * span / notch).toFixed(1)} notches, fadeout ${Math.round((w[3] - w[2]) * span)}px; total ${Math.round((w[3] - w[0]) * span)}px; gap to next ${i < 2 ? Math.round((W[i + 1][0] - w[3]) * span) : 'n/a'}px`))
console.log('empty stage (no callout) px total:', Math.round(((W[0][0]) + (W[1][0] - W[0][3]) + (W[2][0] - W[1][3]) + (1 - W[2][3])) * span))
// screenshots through the track
const marks = { hero0: 0, hero40: 300, hero80: 600, track0: px(0), s1in: px(0.08), s1hold: px(0.19), s1out: px(0.30), gap1: px(0.36), s2hold: px(0.53), s3hold: px(0.87), trackEnd: px(1), tele: geo.teleTop - 56, tele2: geo.teleTop + 700, tele3: geo.teleTop + 1400, miss: geo.missTop }
for (const [k, y] of Object.entries(marks)) {
  await page.mouse.move(683, 400)
  await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y)
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${OUT}/d-${k}.png` })
}
console.log('console', JSON.stringify(logs.slice(0, 5)))
writeFileSync('d1.json', JSON.stringify({ geo, marks }, null, 1))
await browser.close()
