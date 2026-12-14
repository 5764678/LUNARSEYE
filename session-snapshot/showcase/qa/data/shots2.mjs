import { chromium, mkPage, gotoTele } from './lib.mjs'
const b = await chromium.launch()
for (const [w, h] of [[390, 844], [1024, 768]]) {
  const { page, context } = await mkPage(b, { width: w, height: h })
  await page.goto('http://127.0.0.1:4392/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await gotoTele(page, { settleMs: 300 })
  await page.locator('article[aria-labelledby="neo-label"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `shots/patched-${w}.png` })
  await context.close()
}
await b.close()
