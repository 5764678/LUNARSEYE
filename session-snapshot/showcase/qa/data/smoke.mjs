import { chromium, mkPage, snap, gotoTele, real } from './lib.mjs'
const b = await chromium.launch()
const { page, logs, counts, context } = await mkPage(b)
await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
await page.waitForTimeout(2500)
await gotoTele(page)
console.log(JSON.stringify(await snap(page), null, 1))
console.log(counts, real(logs))
await context.close(); await b.close()
