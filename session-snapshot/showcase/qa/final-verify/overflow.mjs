import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const res = []
const vps = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]]
for (const reduced of [false, true]) {
  for (const [w, h] of vps) {
    for (const theme of ['dark', 'light']) {
      const { page, logs, context } = await newPage(browser, { width: w, height: h, theme, reduced, touch: w < 800 })
      await page.goto(BASE, { waitUntil: 'load' })
      await sleep(page, 1200)
      const total = await page.evaluate(() => document.documentElement.scrollHeight)
      let maxOver = 0, offenders = new Set(), samples = 0
      for (let y = 0; y <= total; y += Math.round(h * 0.6)) {
        await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
        await sleep(page, 140)
        const r = await page.evaluate(() => {
          const vw = innerWidth
          const off = []
          for (const el of document.querySelectorAll('main *, header *, footer *')) {
            const rc = el.getBoundingClientRect()
            if (rc.width === 0 || rc.height === 0) continue
            const cs = getComputedStyle(el)
            if (cs.visibility === 'hidden' || cs.display === 'none') continue
            if (rc.right > vw + 1 || rc.left < -1) {
              // ignore full-bleed decorative layers (canvas/glow/img) that are clipped by body overflow-x: clip
              if (el.closest('canvas,.scene-canvas,[aria-hidden="true"].glow,.mission-glow') || ['CANVAS'].includes(el.tagName)) continue
              off.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`)
            }
          }
          return { over: document.documentElement.scrollWidth - vw, bodyOver: document.body.scrollWidth - vw, off: off.slice(0, 4) }
        })
        samples++
        maxOver = Math.max(maxOver, r.over, r.bodyOver)
        r.off.forEach((o) => offenders.add(o))
      }
      res.push({ reduced, vp: `${w}x${h}`, theme, samples, maxOver, edgeElems: [...offenders].slice(0, 6), appLogs: logs.filter((l) => !/Failed to load resource/.test(l)) })
      console.log(JSON.stringify(res.at(-1)))
      await context.close()
    }
  }
}
writeFileSync(`${OUT}/overflow.json`, JSON.stringify(res, null, 1))
await browser.close()
