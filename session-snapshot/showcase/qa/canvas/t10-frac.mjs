import { chromium, newPage, PREVIEW, sleep } from './lib.mjs'
const browser = await chromium.launch()
for (const [w, h, dpr] of [[1366, 768, 1.25], [1281, 721, 1.5], [1535, 865, 1.75], [1920, 1080, 1.25], [1440, 900, 2.625]]) {
  const { context, page } = await newPage(browser, { width: w, height: h, dpr })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1000)
  const r = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); const b = c.getBoundingClientRect(); return { cssW: b.width, cssH: b.height, bmpW: c.width, bmpH: c.height, dpr: devicePixelRatio } })
  const eff = Math.min(r.dpr, 2)
  const devW = r.cssW * r.dpr, devH = r.cssH * r.dpr
  console.log(`${w}x${h}@${dpr}`, JSON.stringify(r), 'device', devW.toFixed(1) + 'x' + devH.toFixed(1), 'scale bitmap->device', (devW / r.bmpW).toFixed(4), (devH / r.bmpH).toFixed(4))
  await context.close()
}
await browser.close()
