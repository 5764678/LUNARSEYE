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
    await page.evaluate(axeSrc)
    const out = {}
    const n = await page.evaluate(() => document.querySelectorAll('#telemetry article').length)
    for (let i = 0; i < n; i++) {
      await page.evaluate((i) => { const e = document.querySelectorAll('#telemetry article')[i]; const r = e.getBoundingClientRect(); window.scrollTo({ top: scrollY + r.top + Math.min(r.height, innerHeight * 0.6) / 2 - innerHeight / 2, behavior: 'instant' }) }, i)
      await page.waitForTimeout(1500)
      out['card' + i] = await page.evaluate(async (i) => {
        const el = document.querySelectorAll('#telemetry article')[i]
        let op = 1, e = el; while (e && e !== document.body) { op *= +getComputedStyle(e).opacity; e = e.parentElement }
        const r = await window.axe.run(el, { runOnly: ['wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2a'], resultTypes: ['violations'] })
        return 'op=' + op.toFixed(2) + ' ' + JSON.stringify(r.violations.map((v) => v.id + ' x' + v.nodes.length + ' ' + (v.nodes[0].any[0]?.message || '').slice(0, 90)))
      }, i)
    }
    console.log(w, theme, JSON.stringify(out, null, 1))
    await ctx.close()
  }
  await browser.close()
})()
