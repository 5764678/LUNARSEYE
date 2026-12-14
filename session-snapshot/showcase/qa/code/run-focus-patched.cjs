const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.goto('http://127.0.0.1:4419/', { waitUntil: 'load' }); await page.waitForTimeout(1000)
  const settle = async () => { let prev = -1, st = 0; for (let k = 0; k < 60 && st < 4; k++) { await page.waitForTimeout(100); const y = await page.evaluate(() => scrollY); st = y === prev ? st + 1 : 0; prev = y } await page.waitForTimeout(900) }
  const d = () => page.evaluate(() => { const e = document.activeElement; let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return { name: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30), eff: Math.round(o * 100) / 100, sy: Math.round(scrollY), outline: getComputedStyle(e).outlineStyle } })
  for (let i = 0; i < 10; i++) { await page.keyboard.press('Tab'); if (i >= 7) { await settle(); console.log('tab', i, JSON.stringify(await d())) } }
  await page.screenshot({ path: '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/focus-skip-patched.png' })
  await browser.close()
})()
