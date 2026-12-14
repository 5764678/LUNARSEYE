const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const reduced of [false, true]) for (const [w, h] of [[1366, 768], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    const page = await ctx.newPage()
    const logs = []
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_FAILED|Failed to load resource/.test(m.text())) logs.push(`${m.type()}: ${m.text().slice(0, 300)}`) })
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto('http://127.0.0.1:5391/', { waitUntil: 'load' }); await page.waitForTimeout(1500)
    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < total; y += 400) { await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y); await page.waitForTimeout(60) }
    await page.click('header [role=switch]'); await page.waitForTimeout(700)
    const rafs = await page.evaluate(() => JSON.stringify(window.__raf))
    console.log(`dev ${w}x${h} reduced=${reduced}: console warnings/errors=${logs.length} raf=${rafs}`, logs.slice(0, 4))
    await ctx.close()
  }
  await browser.close()
})()
