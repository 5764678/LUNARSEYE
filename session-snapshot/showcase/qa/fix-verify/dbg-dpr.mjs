import { chromium, newPage, settle } from '../../tests/harness.mjs'
const browser = await chromium.launch()
const { page, context } = await newPage(browser, { width: 1200, height: 800, dpr: 1 })
await page.goto('http://127.0.0.1:4961/')
await settle(page, 1200)
await page.evaluate(() => {
  window.__ev = []
  const mq = matchMedia('(resolution: 1dppx)')
  mq.addEventListener('change', () => window.__ev.push('mq-change ' + devicePixelRatio))
  window.addEventListener('resize', () => window.__ev.push('resize ' + devicePixelRatio))
})
const cdp = await context.newCDPSession(page)
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 2, mobile: false })
for (const ms of [100, 400, 1000, 2000]) {
  await page.waitForTimeout(ms)
  console.log(ms, JSON.stringify(await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); return { dpr: devicePixelRatio, w: c.width, ev: window.__ev } })))
}
await browser.close()
