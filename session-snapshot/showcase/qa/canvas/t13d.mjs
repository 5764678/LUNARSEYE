import { chromium, newPage, DEV, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
const { context, page, logs } = await newPage(browser, { width: 1440, height: 900 })
await page.addInitScript(() => {
  window.__mql = []
  const mm = window.matchMedia.bind(window)
  window.matchMedia = (q) => { const m = mm(q); if (/reduced-motion/.test(q)) m.addEventListener('change', (e) => window.__mql.push([Math.round(performance.now()), e.matches])); return m }
})
await page.goto(DEV, { waitUntil: 'load' })
await sleep(2500)
await scrollToEl(page, 'orbit', 0.5)
await sleep(1500)
const s = (tag) => page.evaluate((tag) => `${tag}: __raf ${JSON.stringify(window.__raf)} pendingEngine ${window.__qa.snap().pendingEngine} mqEvents ${JSON.stringify(window.__mql)}`, tag)
console.log(await s('before'))
await page.emulateMedia({ reducedMotion: 'reduce' }); await sleep(600)
console.log(await s('reduce'))
await page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(600)
console.log(await s('no-preference'))
console.log('console:', logs.filter((l) => !/ERR_INTERNET|Failed to load/.test(l)))
await browser.close()
