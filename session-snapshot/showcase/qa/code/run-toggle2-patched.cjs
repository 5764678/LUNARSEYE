const { chromium } = require('playwright')
const URL = 'http://127.0.0.1:4419/'
;(async () => {
  const browser = await chromium.launch()
  for (const mode of ['baseline', 'flipped-1x', 'flipped-2x']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1000)
    const flips = mode === 'baseline' ? 0 : mode === 'flipped-1x' ? 1 : 2
    for (let i = 0; i < flips; i++) {
      await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(1000)
      await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(1000)
    }
    const rows = []
    for (const f of [0.05, 0.19, 0.33, 0.53, 0.70, 0.87, 0.95]) {
      await page.evaluate((fr) => { const t = document.getElementById('orbit'); const top = t.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: top + fr * (t.offsetHeight - innerHeight), behavior: 'instant' }) }, f)
      await page.waitForTimeout(2200)
      const s = await page.evaluate(() => ({ cs: [...document.querySelectorAll('.callout')].map((e) => Math.round(parseFloat(getComputedStyle(e).opacity) * 10) / 10), top: Math.round(document.querySelector('.stage-sticky').getBoundingClientRect().top) }))
      rows.push(`${f}: ${JSON.stringify(s.cs)} stickyTop=${s.top}`)
    }
    console.log(`--- ${mode}\n  ` + rows.join('\n  '))
    await ctx.close()
  }
  await browser.close()
})()
