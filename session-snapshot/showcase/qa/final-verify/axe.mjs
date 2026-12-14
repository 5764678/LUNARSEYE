import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const axeSrc = readFileSync('/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/verify-clean/node_modules/axe-core/axe.min.js', 'utf8')
const browser = await chromium.launch()
const rows = []
for (const reduced of [true, false]) {
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    for (const theme of ['dark', 'light']) {
      const { page, context } = await newPage(browser, { width: w, height: h, theme, reduced, touch: w < 500 })
      await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1800)
      await page.evaluate(axeSrc)
      const sections = reduced ? ['whole'] : ['hero', 'telemetry-cards-centred', 'missions']
      for (const sec of sections) {
        if (sec === 'telemetry-cards-centred') {
          // centre each card so reveal opacity is 1 before running axe on it
          const n = await page.evaluate(() => document.querySelectorAll('#telemetry article').length)
          let all = []
          for (let i = 0; i < n; i++) {
            await page.evaluate((i) => { const e = document.querySelectorAll('#telemetry article')[i]; const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + Math.min(r.height, innerHeight * 0.6) / 2 - innerHeight / 2, behavior: 'instant' }) }, i)
            await sleep(page, 1500)
            const v = await page.evaluate(async (i) => { const el = document.querySelectorAll('#telemetry article')[i]; const r = await window.axe.run(el, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] }); return r.violations.map((x) => `${x.id} x${x.nodes.length}`) }, i)
            all = all.concat(v)
          }
          rows.push({ reduced, vp: `${w}x${h}`, theme, sec, violations: all })
        } else if (sec === 'missions') {
          await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant', block: 'center' })); await sleep(page, 1200)
          const v = await page.evaluate(async () => { const r = await window.axe.run(document.getElementById('missions'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] }); return r.violations.map((x) => `${x.id} x${x.nodes.length}`) })
          rows.push({ reduced, vp: `${w}x${h}`, theme, sec, violations: v })
        } else {
          if (sec === 'hero') await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
          await sleep(page, 800)
          const v = await page.evaluate(async (sel) => {
            const r = await window.axe.run(sel === 'whole' ? document : document.querySelector('header, #mission'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] })
            return r.violations.map((x) => `${x.id} x${x.nodes.length} ${x.nodes[0].target.join(' ').slice(0, 50)}`)
          }, sec)
          rows.push({ reduced, vp: `${w}x${h}`, theme, sec, violations: v })
        }
        console.log(JSON.stringify(rows.at(-1)))
      }
      await context.close()
    }
  }
}
writeFileSync(`${OUT}/axe.json`, JSON.stringify(rows, null, 1))
await browser.close()
