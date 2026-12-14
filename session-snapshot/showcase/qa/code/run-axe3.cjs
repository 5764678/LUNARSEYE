const { chromium } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const URL = 'http://127.0.0.1:4417/'
;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.addInitScript((t) => { try { localStorage.setItem('orbital-theme', t) } catch {} }, theme)
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500)
    await page.evaluate(() => { document.querySelector('details').open = true }); await page.waitForTimeout(300)
    await page.evaluate(axeSrc)
    const r = await page.evaluate(async () => {
      const res = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations', 'incomplete'] })
      const eff = (sel) => { try { const e = document.querySelector(sel); let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return Math.round(o * 100) / 100 } catch { return -1 } }
      const f = (list) => list.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: v.nodes.slice(0, 5).map((n) => ({ t: n.target.join(' ').slice(0, 100), eff: eff(n.target[0]), msg: ((n.any[0] || n.all[0] || n.none[0] || {}).message || '').slice(0, 160) })) }))
      return { violations: f(res.violations), incomplete: f(res.incomplete) }
    })
    console.log('=====', theme, 'reduced 1366')
    console.log(JSON.stringify(r, null, 1))
    await ctx.close()
  }
  await browser.close()
})()
