import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
const browser = await chromium.launch()
const { page, context } = await newPage(browser, { width: 1366, height: 768 })
await page.goto(process.env.BASE_URL, { waitUntil: 'load' }); await sleep(page, 1500)
const rows = []
for (let i = 0; i < 16; i++) {
  await page.keyboard.press('Tab'); await sleep(page, 350)
  rows.push(await page.evaluate(() => {
    const e = document.activeElement; if (!e || e === document.body) return null
    let op = 1, x = e; while (x && x !== document.documentElement) { op *= Number(getComputedStyle(x).opacity); x = x.parentElement }
    const cs = getComputedStyle(e)
    return `${e.tagName.toLowerCase()}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 26)}] op=${op.toFixed(2)} outline=${cs.outlineStyle}/${cs.outlineWidth}`
  }))
}
rows.forEach((r) => console.log(r))
await browser.close()
