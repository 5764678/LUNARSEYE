import { createRequire } from 'node:module'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/scroll'
const browser = await chromium.launch()
for (const mode of ['current', 'fixed']) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, colorScheme: 'dark', bypassCSP: true })
  await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort())
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' }); await page.waitForTimeout(900)
  if (mode === 'fixed') await page.addStyleTag({ content: '.stage-sticky a[href="#telemetry"]:focus-visible{opacity:1 !important}' })
  let info = null
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(350)
    info = await page.evaluate(() => { const el = document.activeElement; return { inStage: !!el.closest('.stage-sticky'), opacity: +getComputedStyle(el).opacity, top: Math.round(el.getBoundingClientRect().top), scrollY: Math.round(scrollY), text: el.textContent.trim().slice(0, 30), outline: getComputedStyle(el).outlineStyle + ' ' + getComputedStyle(el).outlineWidth } })
    if (info.inStage) break
  }
  await page.waitForTimeout(600)
  info.opacityAfter = await page.evaluate(() => +getComputedStyle(document.activeElement).opacity)
  console.log(mode, JSON.stringify(info))
  await page.screenshot({ path: `${OUT}/shots/focus-${mode}.png` })
  await context.close()
}
await browser.close()
