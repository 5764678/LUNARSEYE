import { chromium, newPage } from './harness.mjs'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/ux/shots'
const browser = await chromium.launch()
const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'light', scenario: 'ok' })
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
await page.waitForTimeout(1800)
const pos = { hero: 0, s1: 768 + 0.19 * 1536, s3: 768 + 0.87 * 1536, tele: 3072 + 700, miss: 5093 }
for (const [k, y] of Object.entries(pos)) {
  await page.mouse.move(683, 400)
  await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${OUT}/l-${k}.png` })
}
await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
await page.waitForTimeout(1800)
await page.screenshot({ path: `${OUT}/l-footer.png` })
await browser.close()
