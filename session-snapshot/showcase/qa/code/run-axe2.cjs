const { chromium } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const URL = 'http://127.0.0.1:4417/'
async function axeAt(page, label) {
  await page.evaluate(axeSrc)
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] })
    const eff = (sel) => { try { const e = document.querySelector(sel); let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return Math.round(o * 100) / 100 } catch { return -1 } }
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => ({ t: n.target.join(' ').slice(0, 90), eff: eff(n.target[0]), s: (n.any[0] && n.any[0].message || '').slice(0, 130) })) }))
  })
  const real = r.map((v) => ({ ...v, nodes: v.nodes.filter((n) => n.eff >= 0.99) })).filter((v) => v.nodes.length)
  console.log(`  [${label}] violations: ${r.length} raw, ${real.length} with fully-opaque nodes`)
  for (const v of real) { console.log('    ', v.id, v.impact, v.nodes.length); for (const n of v.nodes.slice(0, 4)) console.log('        ', n.t, '|', n.s) }
}
;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['dark', 'light']) for (const [vn, vp, mobile] of [['1366', { width: 1366, height: 768 }, false], ['390', { width: 390, height: 844 }, true]]) {
    console.log(`== ${theme} ${vn}`)
    for (const reduced of [true, false]) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: mobile, isMobile: mobile })
      const page = await ctx.newPage()
      await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
      await page.addInitScript((t) => { try { localStorage.setItem('orbital-theme', t) } catch {} }, theme)
      await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500)
      if (reduced) {
        // all cards at full opacity: one axe pass over the whole static page (open the footer details so its links are checked too)
        await page.evaluate(() => { document.querySelector('details').open = true }); await page.waitForTimeout(300)
        await axeAt(page, 'reduced, whole page')
      } else {
        await axeAt(page, 'normal, top (hero)')
        for (const [lab, sel, off] of [['orbit stage mid-track (callout 2)', '#orbit', 0.5], ['bento (settled)', '#telemetry', 0.0], ['missions + footer', '#missions', 0.0]]) {
          await page.evaluate(([s, f]) => { const t = document.querySelector(s); const top = t.getBoundingClientRect().top + scrollY; window.scrollTo({ top: top + f * (t.offsetHeight - innerHeight) + (s === '#telemetry' ? 300 : 0), behavior: 'instant' }) }, [sel, off])
          await page.waitForTimeout(3200)
          await axeAt(page, lab)
        }
      }
      await ctx.close()
    }
  }
  await browser.close()
})()
