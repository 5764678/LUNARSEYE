import { chromium, newPage, positions, settle } from '../../tests/harness.mjs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify/shots'
const browser = await chromium.launch()
const summary = {}
for (const [w, h] of [[1440, 900], [390, 844]]) {
  for (const theme of ['dark', 'light']) {
    const touch = w < 500
    const { page, logs, context } = await newPage(browser, { width: w, height: h, theme, touch })
    await page.goto(BASE, { waitUntil: 'load' })
    await settle(page, 2200)
    const pos = await positions(page)
    const key = `${w}-${theme}`
    const rec = { overflow: [], themeAttr: await page.evaluate(() => document.documentElement.className + '|' + (document.documentElement.dataset.theme ?? '')) }
    const shoot = async (name) => {
      await settle(page, 1400)
      await page.screenshot({ path: `${OUT}/${key}-${name}.png` })
      rec.overflow.push([name, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)])
    }
    for (const k of ['hero0', 's1', 's2', 's3', 'tele1', 'tele2', 'tele3']) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), pos[k])
      await shoot(k)
    }
    // missions: scroll to center, click each tab
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), pos.missions)
    await settle(page, 1200)
    const tabs = await page.$$('[role="tab"]')
    rec.tabCount = tabs.length
    for (let i = 0; i < tabs.length; i++) {
      await tabs[i].click()
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), pos.missions)
      await shoot(`mission${i + 1}`)
    }
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await shoot('end')
    // full page overflow / console
    rec.logs = logs.filter((l) => !/Failed to load resource/.test(l))
    summary[key] = rec
    console.log(key, JSON.stringify(rec))
    await context.close()
  }
}
await browser.close()
