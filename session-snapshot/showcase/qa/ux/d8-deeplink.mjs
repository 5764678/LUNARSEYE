import { chromium, newPage } from './harness.mjs'
const browser = await chromium.launch()
const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
await page.addInitScript(() => {
  window.__log = []
  const orig = window.scrollTo.bind(window)
  window.scrollTo = (...a) => { window.__log.push(['scrollTo', JSON.stringify(a), new Error().stack.split('\n').slice(2, 4).join('|').replace(/http:\/\/127.0.0.1:4733/g, '')]); return orig(...a) }
  addEventListener('scroll', () => window.__log.push(['scroll', Math.round(scrollY), Math.round(performance.now())]))
  document.addEventListener('DOMContentLoaded', () => window.__log.push(['DCL', Math.round(scrollY), !!document.getElementById('telemetry')]))
  addEventListener('load', () => window.__log.push(['load', Math.round(scrollY), !!document.getElementById('telemetry'), Math.round(document.documentElement.scrollHeight)]))
})
await page.goto('http://127.0.0.1:4733/#telemetry', { waitUntil: 'load' })
await page.waitForTimeout(2500)
console.log(JSON.stringify(await page.evaluate(() => ({ log: window.__log.slice(0, 20), hash: location.hash, y: scrollY, srm: history.scrollRestoration, h: document.documentElement.scrollHeight })), null, 1))
// does the same hash work on a second navigation (hashchange)?
await page.evaluate(() => { location.hash = '#missions' }); await page.waitForTimeout(2200)
console.log('after hashchange to #missions y=', await page.evaluate(() => Math.round(scrollY)))
await browser.close()
