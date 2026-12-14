import { chromium, newPage, PREVIEW, OUT, sleep } from './lib.mjs'
const CAP3 = 'http://127.0.0.1:4932/'
const browser = await chromium.launch()
async function still(url, dpr, theme, file) {
  const { context, page } = await newPage(browser, { width: 800, height: 600, dpr, theme, reduced: true, instr: false })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(1500)
  await page.evaluate(() => document.querySelectorAll('header,main,footer,.glow-layer').forEach((e) => (e.style.visibility = 'hidden')))
  await sleep(400)
  const bmp = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); return [c.width, c.height] })
  await page.screenshot({ path: `${OUT}/shots/${file}.png` })
  await context.close()
  return bmp
}
for (const theme of ['dark', 'light']) {
  console.log(theme, 'dpr2 cap2', await still(PREVIEW, 2, theme, `sharp-${theme}-dpr2-cap2`))
  console.log(theme, 'dpr3 cap2', await still(PREVIEW, 3, theme, `sharp-${theme}-dpr3-cap2`))
  console.log(theme, 'dpr3 cap3', await still(CAP3, 3, theme, `sharp-${theme}-dpr3-cap3`))
}
await browser.close()
