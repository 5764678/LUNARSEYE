import { chromium, newPage, DEV, PREVIEW, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1440, height: 900 })
await page.goto(DEV, { waitUntil: 'load' })
await sleep(2000)
await page.evaluate(() => { window.__qa.trackBursts = true })
await scrollToEl(page, 'telemetry', 0.4)
await sleep(22000)
const bursts = await page.evaluate(() => window.__qa.bursts)
console.log('burst starts:', bursts.length, bursts.map((b) => b.t).join(','))
const seen = new Set()
for (const b of bursts) {
  const key = b.stack.slice(0, 12).join('|')
  if (seen.has(key)) continue
  seen.add(key)
  console.log('--- t=', b.t); console.log(b.stack.join('\n'))
}
await browser.close()
