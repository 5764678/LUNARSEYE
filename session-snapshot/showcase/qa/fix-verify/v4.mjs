// Canvas: pixel budget, DPR change, governor, footer fade; short viewport and 320px chrome layout.
import { chromium, newPage, positions, settle } from '../../tests/harness.mjs'

const BASE = 'http://127.0.0.1:4961/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/fix-verify/shots'
const browser = await chromium.launch()
const note = (k, v) => console.log(k, JSON.stringify(v))
const bitmap = (page) => page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); return { w: c.width, h: c.height, css: [c.clientWidth, c.clientHeight] } })

// 1. pixel budget
for (const [w, h, dpr] of [[1440, 900, 2], [2560, 1440, 2], [390, 844, 3], [1366, 768, 1]]) {
  const { page, context } = await newPage(browser, { width: w, height: h, dpr })
  await page.goto(BASE)
  await settle(page, 1200)
  const b = await bitmap(page)
  note(`bitmap-${w}x${h}@${dpr}`, { ...b, mp: +((b.w * b.h) / 1e6).toFixed(2), scale: +(b.w / b.css[0]).toFixed(3) })
  await context.close()
}

// 2. runtime DPR change (CDP) while running, and while paused in the bento
{
  const { page, context } = await newPage(browser, { width: 1200, height: 800, dpr: 1 })
  await page.goto(BASE)
  await settle(page, 1200)
  const cdp = await context.newCDPSession(page)
  note('dpr-before', await bitmap(page))
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 2, mobile: false })
  await page.waitForTimeout(400)
  note('dpr-after-running(0.4s)', await bitmap(page))
  const pos = await positions(page)
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), pos.tele1 + 900)
  await settle(page, 800)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
  await page.waitForTimeout(400)
  note('dpr-after-paused(0.4s)', await bitmap(page))
  await context.close()
}

// 3. governor: heavy DPR 2 viewport on software raster steps the bitmap down over time
{
  const { page, context } = await newPage(browser, { width: 1440, height: 900, dpr: 2 })
  await page.goto(BASE)
  const series = []
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(2000)
    const b = await bitmap(page)
    series.push(+(b.w / b.css[0]).toFixed(2))
  }
  note('governor-scale-over-12s', series)
  await context.close()
}

// 4. footer fade: canvas opacity while the footer slides over the mission section
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768, theme: 'light' })
  await page.goto(BASE)
  await settle(page, 1500)
  const pos = await positions(page)
  const missionEnd = await page.evaluate(() => { const s = document.getElementById('missions').getBoundingClientRect(); return Math.round(s.bottom + scrollY - innerHeight) })
  const out = []
  for (const d of [0, 120, 240, 360, 480]) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), missionEnd + d)
    await settle(page, 900)
    out.push({ d, opacity: await page.evaluate(() => +(+getComputedStyle(document.querySelector('canvas.scene-canvas')).opacity).toFixed(2)) })
    await page.screenshot({ path: `${OUT}/fade-${d}.png` })
  }
  note('footer-fade', out)
  await context.close()
}

// 5. short viewports + 320 chrome
for (const [w, h] of [[320, 256], [320, 300], [400, 300], [320, 568], [844, 390]]) {
  const { page, context } = await newPage(browser, { width: w, height: h, touch: w < 500 })
  await page.goto(BASE)
  await settle(page, 1200)
  const res = []
  for (const frac of [0.18, 0.51, 0.84]) {
    await page.evaluate((f) => {
      const t = document.getElementById('orbit'); const top = t.getBoundingClientRect().top + scrollY
      window.scrollTo({ top: top + (t.offsetHeight - innerHeight) * f, behavior: 'instant' })
    }, frac)
    await settle(page, 1300)
    res.push(await page.evaluate(() => {
      const vis = [...document.querySelectorAll('.callout')].find((c) => +getComputedStyle(c).opacity > 0.9)
      if (!vis) return null
      const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
      const rects = [...vis.querySelectorAll('p,h2')].filter((e) => e.offsetParent !== null).map((e) => r(e))
      const top = Math.min(...rects.map((x) => x[1]))
      const ticks = [...document.querySelectorAll('button[aria-label^="Go to stage"]')].map(r)
      const skip = r(document.querySelector('a[href="#telemetry"]'))
      const hdr = r(document.querySelector('header'))
      const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
      return { calloutTop: top, headerBottom: hdr[3], ticksSkipOverlap: ticks.map((t) => overlap(t, skip)).reduce((a, b) => a + b, 0), ticksRight: Math.max(...ticks.map((t) => t[2])), skipLeft: skip[0], rectsBottom: Math.max(...rects.map((x) => x[3])) }
    }))
  }
  note(`short-${w}x${h}`, res)
  await context.close()
}
await browser.close()
