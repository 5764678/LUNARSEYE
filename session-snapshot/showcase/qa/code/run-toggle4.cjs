const { chromium } = require('playwright')
const crypto = require('crypto')
const URL = 'http://127.0.0.1:4417/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/'
;(async () => {
  const browser = await chromium.launch()
  for (const mode of ['baseline', 'after reduce->normal flip']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1000)
    if (mode !== 'baseline') { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(900); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(900) }
    await page.evaluate(() => { const t = document.getElementById('orbit'); const top = t.getBoundingClientRect().top + scrollY; scrollTo({ top: top + 0.53 * (t.offsetHeight - innerHeight), behavior: 'instant' }) })
    await page.waitForTimeout(2500)
    const a = await page.screenshot(); await page.waitForTimeout(700); const b = await page.screenshot()
    const h = (x) => crypto.createHash('md5').update(x).digest('hex').slice(0, 8)
    console.log(`${mode}: frame A ${h(a)} frame B ${h(b)} -> canvas animating: ${h(a) !== h(b)}`)
    require('fs').writeFileSync(OUT + `orbit053-${mode.startsWith('base') ? 'baseline' : 'afterflip'}.png`, a)
    await ctx.close()
  }
  // skip link
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(800)
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
  console.log('skip link -> focus:', await page.evaluate(() => document.activeElement.id + ' / hash=' + location.hash))
  await browser.close()
})()
