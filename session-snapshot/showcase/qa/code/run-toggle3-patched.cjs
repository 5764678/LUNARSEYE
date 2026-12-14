const { chromium } = require('playwright')
const URL = 'http://127.0.0.1:4419/'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1000)
  const probe = () => page.evaluate(() => ({
    scrollY: Math.round(scrollY),
    heroOpacity: getComputedStyle(document.querySelector('#mission > div')).opacity,
    heroStyle: document.querySelector('#mission > div').getAttribute('style'),
    cardOpacity: [...document.querySelectorAll('#telemetry .grid > div')].map((e) => Math.round(parseFloat(getComputedStyle(e).opacity) * 100) / 100),
  }))
  await page.evaluate(() => scrollTo({ top: 380, behavior: 'instant' })); await page.waitForTimeout(2000)
  console.log('normal, scrollY 380:', JSON.stringify(await probe()))
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(1500)
  console.log('after switching to reduce (same scroll):', JSON.stringify(await probe()))
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(1500)
  console.log('reduce, back at top:', JSON.stringify(await probe()))
  await page.screenshot({ path: '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/toggle-reduce-top.png' })
  await browser.close()
})()
