import { chromium, mkPage, gotoTele } from './lib.mjs'
import { SCENARIOS } from './scenarios.mjs'
const b = await chromium.launch()
const jobs = [
  ['apod-real-long', 390, 844, 'apod'], ['apod-video-thumb', 390, 844, 'apod'], ['apod-429-json', 390, 844, 'apod'],
  ['neo-hazardous', 320, 568, 'neo'], ['neo-count0', 390, 844, 'neo'], ['neo-big-numbers', 390, 844, 'neo'], ['neo-nan', 1366, 768, 'neo'],
  ['iss-both-down', 1366, 768, 'iss'],
]
for (const [id, w, h, which] of jobs) {
  const sc = SCENARIOS.find((s) => s.id === id)
  const { page, context } = await mkPage(b, { width: w, height: h, h: sc.h })
  await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
  await page.waitForTimeout(250)
  await gotoTele(page, { settleMs: 150 })
  const sel = { apod: 'article[aria-labelledby="apod-title"]', neo: 'article[aria-labelledby="neo-label"]', iss: 'article[aria-labelledby="iss-label"]' }[which]
  await page.locator(sel).scrollIntoViewIfNeeded()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `shots/${id}-${w}-pre.png` })
  await page.waitForTimeout(4000)
  await page.locator(sel).scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `shots/${id}-${w}-fin.png` })
  await context.close()
}
await b.close()
