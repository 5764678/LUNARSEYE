import { chromium, newPage } from './harness.mjs'
import { writeFileSync } from 'node:fs'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/ux/shots'
const browser = await chromium.launch()
const out = {}
// moving ISS mock
const { context, page, logs } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
let k = 0
const sample = JSON.parse((await import('node:fs')).readFileSync('/tmp/claude-0/s/394161030896/scratchpad/showcase/samples/iss.wheretheiss.sample.json', 'utf8'))
await context.route('https://api.wheretheiss.at/**', (route) => {
  k++
  const t = Math.floor(Date.now() / 1000)
  route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ...sample, timestamp: t, latitude: -16.6 + (k * 0.34), longitude: -153.12 + k * 0.4 }) })
})
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
await page.waitForTimeout(1200)
const teleTop = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
await page.evaluate((y) => scrollTo({ top: y + 900, behavior: 'instant' }), teleTop)
await page.waitForTimeout(2500)
await page.evaluate(() => {
  const card = document.querySelector('article[aria-labelledby="iss-label"]')
  const nums = [...card.querySelectorAll('.tnum')]
  window.__m = nums.map(() => ({ muts: [], })) 
  nums.forEach((n, i) => new MutationObserver((l) => { for (const m of l) window.__m[i].muts.push([Math.round(performance.now()), n.textContent]) }).observe(n, { childList: true, characterData: true, subtree: true }))
  window.__nums = nums.map((n) => n.textContent)
})
await page.waitForTimeout(31000)
const m = await page.evaluate(() => ({ nums: window.__nums, m: window.__m.map((x) => x.muts) }))
const names = ['lat', 'lon', 'alt', 'vel']
m.m.forEach((muts, i) => {
  if (!muts.length) { console.log(names[i], 'no changes in 31s'); return }
  // group into bursts (gaps > 400ms)
  const bursts = []
  let cur = [muts[0]]
  for (let j = 1; j < muts.length; j++) { if (muts[j][0] - muts[j - 1][0] > 400) { bursts.push(cur); cur = [] } cur.push(muts[j]) }
  bursts.push(cur)
  const dur = bursts.map((b) => b[b.length - 1][0] - b[0][0])
  console.log(names[i], 'mutations', muts.length, 'bursts', bursts.length, 'burst durations ms', JSON.stringify(dur), 'start->end', muts[0][1], '->', muts[muts.length - 1][1], 'duty cycle in motion', Math.round(dur.reduce((a, b) => a + b, 0) / 31000 * 100) + '%')
})
out.issRequests = k
console.log('ISS requests in ~34s', k)
// hover scale + cursor
await page.evaluate((y) => scrollTo({ top: y + 700, behavior: 'instant' }), teleTop)
await page.waitForTimeout(1500)
const box = await page.locator('article[aria-labelledby="iss-label"]').boundingBox()
const before = await page.evaluate(() => getComputedStyle(document.querySelector('article[aria-labelledby="iss-label"]')).transform)
await page.mouse.move(box.x + 100, box.y + 100); await page.waitForTimeout(700)
const after = await page.evaluate(() => getComputedStyle(document.querySelector('article[aria-labelledby="iss-label"]')).transform)
console.log('card transform before/after hover', before, after)
out.hover = { before, after }
// pointer parallax on canvas: compare hero canvas at two pointer positions
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(1200)
await page.mouse.move(100, 600, { steps: 5 }); await page.waitForTimeout(1500)
const a = await page.screenshot({ clip: { x: 0, y: 380, width: 1366, height: 388 } })
await page.mouse.move(1260, 300, { steps: 5 }); await page.waitForTimeout(1500)
const b = await page.screenshot({ clip: { x: 0, y: 380, width: 1366, height: 388 } })
await page.screenshot({ path: `${OUT}/pp-b.png`, clip: { x: 0, y: 380, width: 1366, height: 388 } })
const { default: _ } = { default: null }
writeFileSync(`${OUT}/pp-a.png`, a)
// mission crossfade frames
await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(1800)
await page.screenshot({ path: `${OUT}/x-0.png` })
const tab = page.locator('[role=tab]', { hasText: 'Perseverance' })
await tab.click()
const t0 = Date.now()
for (const ms of [120, 260, 420, 700, 1200]) {
  await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)))
  await page.screenshot({ path: `${OUT}/x-${ms}.png` })
}
// panel opacity overlap
await page.locator('[role=tab]', { hasText: 'James Webb' }).click()
const ops = []
for (let i = 0; i < 14; i++) { ops.push(await page.evaluate(() => [...document.querySelectorAll('.mission-panel')].map((p) => +(+getComputedStyle(p).opacity).toFixed(2)))); await page.waitForTimeout(50) }
console.log('panel opacities during switch (3 panels, every ~50ms)', JSON.stringify(ops))
out.panelOps = ops
// theme toggle timing
const toggle = page.locator('[role=switch]').first()
const c0 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
await toggle.click()
const cs = []
for (let i = 0; i < 8; i++) { cs.push(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)); await page.waitForTimeout(80) }
console.log('body bg during theme toggle', c0, JSON.stringify(cs))
console.log('console', JSON.stringify(logs.slice(0, 5)))
writeFileSync('d5.json', JSON.stringify(out, null, 1))
await browser.close()
