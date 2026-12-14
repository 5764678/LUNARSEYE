import { chromium, newPage, PREVIEW, sleep } from './lib.mjs'
const browser = await chromium.launch()
for (const th of [1, 4]) {
  const rows = []
  for (let i = 0; i < 4; i++) {
    const { context, page } = await newPage(browser, { width: 1440, height: 900 })
    const cdp = await context.newCDPSession(page)
    if (th > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: th })
    await page.goto(PREVIEW, { waitUntil: 'load' })
    await sleep(1200)
    const r = await page.evaluate(() => {
      const p = Object.fromEntries(performance.getEntriesByType('paint').map((e) => [e.name, Math.round(e.startTime)]))
      const ws = window.__qa.cv.widthSets[0]
      return { fp: p['first-paint'], fcp: p['first-contentful-paint'], firstCanvasSizing: ws ? Math.round(ws.t) : null }
    })
    rows.push(r)
    await context.close()
  }
  console.log('throttle', th, JSON.stringify(rows))
}
await browser.close()
