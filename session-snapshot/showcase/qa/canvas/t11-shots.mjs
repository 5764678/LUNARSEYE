import { chromium, newPage, PREVIEW, OUT, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1440, height: 900, dpr: 1, instr: false })
await page.goto(PREVIEW, { waitUntil: 'load' })
await sleep(1500)
await scrollToEl(page, 'orbit', 0.5)
await sleep(3000)
for (const [w, h] of [[1000, 640], [1300, 800], [700, 900], [1440, 900]]) {
  await page.setViewportSize({ width: w, height: h })
  await sleep(900)
}
await page.screenshot({ path: `${OUT}/shots/after-resize-orbit-1440.png` })
await page.setViewportSize({ width: 820, height: 560 })
await sleep(900)
await page.screenshot({ path: `${OUT}/shots/after-resize-orbit-820x560.png` })
await browser.close()
