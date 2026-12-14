const { chromium } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const URL = 'http://127.0.0.1:4961/'
;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[1366, 768], [390, 844]]) for (const theme of ['dark', 'light']) for (const reduced of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference', colorScheme: theme })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.addInitScript((t) => { try { localStorage.setItem('orbital-theme', t) } catch {} }, theme)
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500)
    await page.evaluate(() => { document.querySelector('details').open = true })
    // scroll the whole page once so in-view reveals have finished before axe measures colours
    const H = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < H; y += 500) { await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y); await page.waitForTimeout(120) }
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(800)
    for (const frac of [null, 0.18, 0.51]) {
      if (frac !== null && !reduced) {
        await page.evaluate((f) => { const t = document.getElementById('orbit'); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY + (t.offsetHeight - innerHeight) * f, behavior: 'instant' }) }, frac)
        await page.waitForTimeout(1600)
      } else if (frac !== null) continue
      await page.evaluate(axeSrc)
      const r = await page.evaluate(async () => {
        const res = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] })
        return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + ((n.any[0] || n.all[0] || n.none[0] || {}).message || '').slice(0, 120)) }))
      })
      console.log(`${w} ${theme} ${reduced ? 'reduced' : 'motion'} scrollFrac=${frac}`, JSON.stringify(r))
    }
    await ctx.close()
  }
  await browser.close()
})()
