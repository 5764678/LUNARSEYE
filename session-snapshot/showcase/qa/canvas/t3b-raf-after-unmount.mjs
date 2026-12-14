import { chromium, newPage, DEV, PREVIEW, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
for (const mode of ['mounted-idle-hero', 'mounted-idle-bento', 'after-unmount', 'after-unmount-no-scroll-ever']) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(DEV, { waitUntil: 'load' })
  await sleep(2000)
  if (mode === 'mounted-idle-bento') { await scrollToEl(page, 'telemetry', 0.4); await sleep(2500) }
  if (mode === 'after-unmount') { await scrollToEl(page, 'telemetry', 0.4); await sleep(1500) }
  if (mode.startsWith('after-unmount')) { await page.evaluate(() => window.__orbital.unmount()); await sleep(800) }
  await page.evaluate(() => {
    const Q = window.__qa
    Q.names = new Map()
    const orig = window.requestAnimationFrame
    window.requestAnimationFrame = (cb) => {
      const k = (cb.name || 'anon') + ' :: ' + String(cb).slice(0, 70).replace(/\s+/g, ' ')
      Q.names.set(k, (Q.names.get(k) || 0) + 1)
      return orig(cb)
    }
  })
  const a = await page.evaluate(() => window.__qa.snap())
  await sleep(2000)
  const b = await page.evaluate(() => ({ s: window.__qa.snap(), names: [...window.__qa.names] }))
  console.log(mode, 'rAF fired/s', (b.s.fired - a.fired) / 2, 'engine clear/s', (b.s.clear - a.clear) / 2, 'pendingTotal', b.s.pendingTotal)
  console.log('  callers:', JSON.stringify(b.names))
  await context.close()
}
await browser.close()
