const { chromium } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[1366, 768], [390, 844]]) for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.addInitScript((t) => { try { localStorage.setItem('orbital-theme', t) } catch {} }, theme)
    await page.goto('http://127.0.0.1:4961/', { waitUntil: 'load' }); await page.waitForTimeout(1200)
    await page.evaluate(() => { document.querySelector('details').open = true })
    const out = {}
    for (const sel of ['#telemetry', 'footer', '#missions']) {
      await page.evaluate((s) => { const e = document.querySelector(s); if (e) window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }) }, sel)
      await page.waitForTimeout(1800)
      await page.evaluate(axeSrc)
      out[sel] = await page.evaluate(async (s) => {
        const el = document.querySelector(s); if (!el) return 'missing'
        const r = await window.axe.run(el, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] })
        return r.violations.map((v) => v.id + ' x' + v.nodes.length + ' ' + v.nodes[0].target.join(' ').slice(0, 70) + ' :: ' + (v.nodes[0].any[0]?.message || '').slice(0, 110))
      }, sel)
    }
    console.log(w, theme, JSON.stringify(out))
    await ctx.close()
  }
  await browser.close()
})()
