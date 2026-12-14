import { chromium, mkPage, snap, gotoTele, real } from './lib.mjs'
const b = await chromium.launch()
const { page, context, logs } = await mkPage(b)
await page.clock.install()
await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
await page.clock.runFor(3000)
await page.waitForTimeout(500)
const read = () => page.evaluate(() => {
  const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  return { dot: document.querySelector('button[aria-label^="Data status"]').getAttribute('aria-label'), apod: t(document.querySelector('article[aria-labelledby="apod-title"] .micro.inline-flex')), neo: t(document.querySelector('article[aria-labelledby="neo-label"] .micro.inline-flex')), iss: t(document.querySelector('article[aria-labelledby="iss-label"] .micro.inline-flex')) }
})
console.log('t=3s   ', JSON.stringify(await read()))
// take the ISS feed away, then leave the tab open for 3 hours
await context.route('http://api.open-notify.org/**', (r) => r.abort('connectionrefused'))
await context.route('https://api.wheretheiss.at/**', (r) => r.abort('connectionrefused'))
for (const [label, ms] of [['+10 min', 10 * 60e3], ['+3 h', 3 * 3600e3], ['+8 h', 8 * 3600e3]]) {
  await page.clock.fastForward(ms)
  await page.waitForTimeout(400)
  console.log(label.padEnd(8), JSON.stringify(await read()))
}
console.log('console', real(logs).slice(0, 3))
await context.close(); await b.close()
