import { chromium, newPage, DEV, PREVIEW, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
for (const [label, url] of [['PROD', PREVIEW], ['DEV', DEV]]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(2000)
  const idle0 = await page.evaluate(() => window.__qa.snap())
  await sleep(2000)
  const idle1 = await page.evaluate(() => window.__qa.snap())
  console.log(label, 'hero idle (never scrolled): rAF/s', (idle1.fired - idle0.fired) / 2, 'engine clear/s', (idle1.clear - idle0.clear) / 2)
  await scrollToEl(page, 'telemetry', 0.4)
  const series = []
  let prev = await page.evaluate(() => window.__qa.snap())
  for (let i = 0; i < 12; i++) {
    await sleep(1000)
    const cur = await page.evaluate(() => window.__qa.snap())
    series.push(cur.fired - prev.fired)
    prev = cur
  }
  console.log(label, 'bento idle rAF per second over 12 s:', series.join(','), 'engine clear total', prev.clear - idle1.clear)
  const by = await page.evaluate(() => [...window.__qa.raf.byKey].map(([k, v]) => ({ k, n: v.n, stack: v.stack })).sort((a, b) => b.n - a.n).slice(0, 6))
  console.log(JSON.stringify(by, null, 1))
  await context.close()
}
await browser.close()
