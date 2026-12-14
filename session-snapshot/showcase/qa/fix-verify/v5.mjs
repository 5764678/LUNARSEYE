import { chromium, newPage, settle } from '../../tests/harness.mjs'
const browser = await chromium.launch()
for (const [w, h] of [[320, 568], [360, 640], [320, 256]]) {
  const { page, context } = await newPage(browser, { width: w, height: h, touch: true })
  await page.goto('http://127.0.0.1:4961/')
  await settle(page, 1200)
  await page.evaluate(() => { const t = document.getElementById('orbit'); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY + (t.offsetHeight - innerHeight) * 0.5, behavior: 'instant' }) })
  await settle(page, 1300)
  const r = await page.evaluate(() => {
    const rect = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    const skip = [...document.querySelectorAll('a')].find((a) => a.textContent.includes('Skip to telemetry') && a.offsetParent)
    const ticks = [...document.querySelectorAll('button[aria-label^="Go to stage"]')].map(rect)
    const s = rect(skip)
    const ov = ticks.map((t) => Math.max(0, Math.min(t[2], s[2]) - Math.max(t[0], s[0])) * Math.max(0, Math.min(t[3], s[3]) - Math.max(t[1], s[1])))
    return { skip: s, ticks, overlapPx: ov }
  })
  console.log(`${w}x${h}`, JSON.stringify(r))
  await context.close()
}
await browser.close()
