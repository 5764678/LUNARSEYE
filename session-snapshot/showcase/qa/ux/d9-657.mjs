import { chromium, newPage } from './harness.mjs'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/ux/shots'
const browser = await chromium.launch()
const { page } = await newPage(browser, { width: 1366, height: 657, theme: 'dark', scenario: 'ok' })
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' }); await page.waitForTimeout(2000)
await page.screenshot({ path: `${OUT}/s657-hero.png` })
const m = await page.evaluate(() => document.getElementById('missions').getBoundingClientRect().top + scrollY)
await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), m); await page.waitForTimeout(1800)
await page.screenshot({ path: `${OUT}/s657-miss.png` })
await page.locator('[role=tab]', { hasText: 'James Webb' }).click(); await page.waitForTimeout(1500)
await page.screenshot({ path: `${OUT}/s657-jwst.png` })
await browser.close()
