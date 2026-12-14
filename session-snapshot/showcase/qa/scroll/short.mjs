import { createRequire } from 'node:module'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')
const browser = await chromium.launch()
for (const [w, h] of [[320, 256], [320, 300], [400, 300]]) {
  for (const mode of ['current', 'fixed']) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, bypassCSP: true })
    await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort())
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' }); await page.waitForTimeout(800)
    if (mode === 'fixed') await page.addStyleTag({ content: '@media (max-height: 340px){ .callout-big, .callout-label { display:none !important } }' })
    const out = []
    for (const p of [0.125, 0.5, 0.833]) {
      await page.evaluate((p) => { const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky'); scrollTo({ top: t.getBoundingClientRect().top + scrollY + (t.offsetHeight - s.offsetHeight) * p, behavior: 'instant' }) }, p)
      await page.waitForTimeout(1600)
      out.push(await page.evaluate(() => {
        const c = [...document.querySelectorAll('.callout')].find((x) => Number(getComputedStyle(x).opacity) > 0.9)
        const ticks = [...document.querySelectorAll('.stage-sticky .w-12')].map((e) => e.getBoundingClientRect())
        const skip = document.querySelector('.stage-sticky a[href="#telemetry"]').getBoundingClientRect()
        const kids = [...c.children].filter((k) => getComputedStyle(k).display !== 'none')
        const top = Math.min(...kids.map((k) => k.getBoundingClientRect().top))
        return { calloutTop: Math.round(top), headerBottom: 56, chromeBottom: Math.round(Math.max(skip.bottom, ...ticks.map((t) => t.bottom))) }
      }))
    }
    console.log(w + 'x' + h, mode, JSON.stringify(out))
    await context.close()
  }
}
await browser.close()
