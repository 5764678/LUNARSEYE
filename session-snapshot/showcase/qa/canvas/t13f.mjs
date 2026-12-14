import { chromium, newPage, sleep, scrollToEl, PREVIEW } from './lib.mjs'
const URL = process.env.URL ?? PREVIEW // works on the preview build too
const browser = await chromium.launch()
const draws = async (page, ms = 800) => { const a = await page.evaluate(() => window.__qa.snap().clear); await sleep(ms); const b = await page.evaluate(() => window.__qa.snap().clear); return +((b - a) / (ms / 1000)).toFixed(0) }
// Scenario A: load with motion, flip reduced on then off while at orbit 50%
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(URL, { waitUntil: 'load' }); await sleep(2000)
  await scrollToEl(page, 'orbit', 0.5); await sleep(1200)
  await page.evaluate(() => { window.__o = document.getElementById('orbit') })
  console.log('A0 motion, orbit 50%: draws/s', await draws(page))
  await page.emulateMedia({ reducedMotion: 'reduce' }); await sleep(600)
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(900)
  console.log('A1 back to motion, same scroll: draws/s', await draws(page), '| #orbit is the same node:', await page.evaluate(() => document.getElementById('orbit') === window.__o), '| old node still connected:', await page.evaluate(() => window.__o.isConnected))
  for (const [id, f] of [['mission', 0.1], ['orbit', 0.2], ['orbit', 0.5], ['orbit', 0.85]]) {
    await scrollToEl(page, id, f); await sleep(1200)
    console.log(`A2 scroll to ${id} ${f}: draws/s`, await draws(page))
  }
  await context.close()
}
// Scenario B: page loaded with reduced motion, user turns it off
{
  const { context, page } = await newPage(browser, { width: 1440, height: 900, reduced: true })
  await page.goto(URL, { waitUntil: 'load' }); await sleep(2000)
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(900)
  for (const [id, f] of [['mission', 0], ['orbit', 0.2], ['orbit', 0.5], ['orbit', 0.85], ['missions', 0.4]]) {
    await scrollToEl(page, id, f); await sleep(1500)
    console.log(`B  loaded reduced -> motion; ${id} ${f}: draws/s`, await draws(page))
  }
  await context.close()
}
await browser.close()
