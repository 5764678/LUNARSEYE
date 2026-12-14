const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.goto('http://127.0.0.1:4961/', { waitUntil: 'load' }); await page.waitForTimeout(1200)
  for (const wait of [300, 1800, 4000]) {
    await page.evaluate(() => { const e = document.querySelector('#telemetry'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }) })
    await page.waitForTimeout(wait)
    console.log(wait, await page.evaluate(() => { const out = []; let e = document.querySelector('#iss-label'); while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.opacity !== '1') out.push(e.tagName + '.' + String(e.className).slice(0, 40) + ' op=' + cs.opacity + ' transform=' + cs.transform.slice(0,30)); e = e.parentElement } return out }))
  }
  await browser.close()
})()
