import { chromium, newPage } from './harness.mjs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
let k = 0
await context.route('http://api.open-notify.org/**', (route) => {
  k++
  route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: String(-153.12 + k * 0.4), latitude: String(-16.6 + k * 0.34) }, message: 'success' }) })
})
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
await page.waitForTimeout(1200)
const teleTop = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
await page.evaluate((y) => scrollTo({ top: y + 900, behavior: 'instant' }), teleTop)
await page.waitForTimeout(3000)
await page.evaluate(() => {
  const card = document.querySelector('article[aria-labelledby="iss-label"]')
  const nums = [...card.querySelectorAll('.tnum')]
  window.__m = nums.map(() => [])
  nums.forEach((n, i) => new MutationObserver((l) => { for (const m of l) window.__m[i].push([Math.round(performance.now()), n.textContent]) }).observe(n, { childList: true, characterData: true, subtree: true }))
})
await page.waitForTimeout(30000)
const m = await page.evaluate(() => window.__m)
const names = ['lat', 'lon', 'alt', 'vel']
m.forEach((muts, i) => {
  if (!muts.length) { console.log(names[i], 'no changes in 30 s'); return }
  const bursts = []; let cur = [muts[0]]
  for (let j = 1; j < muts.length; j++) { if (muts[j][0] - muts[j - 1][0] > 400) { bursts.push(cur); cur = [] } cur.push(muts[j]) }
  bursts.push(cur)
  const dur = bursts.map((b) => b[b.length - 1][0] - b[0][0])
  console.log(names[i], 'mutations', muts.length, 'bursts', bursts.length, 'burst ms', JSON.stringify(dur), 'first->last', muts[0][1], '->', muts[muts.length - 1][1], 'in-motion duty', Math.round(dur.reduce((a, b) => a + b, 0) / 30000 * 100) + '%')
})
console.log('ISS polls', k)
await browser.close()
