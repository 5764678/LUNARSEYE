import { chromium, newPage, PREVIEW, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1440, height: 900 })
await page.goto(PREVIEW, { waitUntil: 'load' })
await sleep(1500)
await scrollToEl(page, 'orbit', 0.5)
await sleep(1500)
const rate = async (ms = 1000) => { const a = await page.evaluate(() => window.__qa.snap()); await sleep(ms); const b = await page.evaluate(() => window.__qa.snap()); return { clearPerS: +((b.clear - a.clear) / (ms / 1000)).toFixed(1), pendingEngine: b.pendingEngine, listeners: b.listeners, RO: b.RO } }
console.log('motion   ', JSON.stringify(await rate()))
for (let i = 0; i < 3; i++) {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await sleep(500)
  const r = await rate(800)
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(500)
  const m = await rate(800)
  console.log(`cycle ${i}: reduced`, JSON.stringify(r), '| back to motion', JSON.stringify(m))
}
await browser.close()
