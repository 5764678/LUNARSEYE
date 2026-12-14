const { chromium } = require('playwright')
const URL = 'http://127.0.0.1:4417/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/'
;(async () => {
  const browser = await chromium.launch()
  for (const start of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, reducedMotion: start })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1000)
    const goto = async (frac) => { await page.evaluate((f) => { const t = document.getElementById('orbit'); const top = t.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: top + f * (t.offsetHeight - innerHeight), behavior: 'instant' }) }, frac); await page.waitForTimeout(2500) }
    const state = () => page.evaluate(() => ({ sticky: !!document.querySelector('.stage-sticky'), callouts: [...document.querySelectorAll('.callout')].map((e) => Math.round(parseFloat(getComputedStyle(e).opacity) * 100) / 100), ticks: [...document.querySelectorAll('.stage-sticky .h-full.origin-left')].map((e) => e.style.transform) }))
    const flip = start === 'no-preference' ? 'reduce' : 'no-preference'
    console.log(`--- start ${start}`)
    if (start === 'no-preference') { await goto(0.53); console.log('initial @0.53', JSON.stringify(await state())) }
    await page.emulateMedia({ reducedMotion: flip }); await page.waitForTimeout(1200)
    await page.emulateMedia({ reducedMotion: start }); await page.waitForTimeout(1200)
    await goto(0.53); console.log('after flip+back @0.53', JSON.stringify(await state()))
    await page.screenshot({ path: OUT + `toggle-${start}-after.png` })
    await goto(0.87); console.log('after flip+back @0.87', JSON.stringify(await state()))
    // also after reload everything fine?
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1000); await goto(0.53); console.log('after reload @0.53', JSON.stringify(await state()))
    await ctx.close()
  }
  // hidden-panel term focusability, settled
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(800)
  await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(1500)
  await page.click('[role=tab]:nth-child(2)'); await page.waitForTimeout(1200)
  console.log('hidden-panel terms focusable (settled):', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=tabpanel][data-active=false] .term, [role=tabpanel][data-active=false] a, [role=tabpanel][data-active=false] button')].map((b) => { b.focus(); return document.activeElement === b }))))
  await ctx.close()
  await browser.close()
})()
