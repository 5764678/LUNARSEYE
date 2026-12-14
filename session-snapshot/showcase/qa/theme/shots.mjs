import { chromium, newPage, positions, settle, scrollTo, VPS, THEMES, OUT } from './common.mjs'
const browser = await chromium.launch()
const report = []
for (const vp of VPS) for (const theme of THEMES) {
  const { context, page, logs } = await newPage(browser, { width: vp.width, height: vp.height, theme, dpr: 1, touch: vp.touch })
  await page.goto(process.env.BASE_URL, { waitUntil: 'load' }); await settle(page, 1500)
  const th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
  const pos = await positions(page)
  for (const [name, y] of Object.entries(pos)) {
    await scrollTo(page, y); await settle(page, 1400)
    await page.screenshot({ path: `${OUT}/shots/${vp.name}-${theme}-${name}.png` })
  }
  // missions tabs
  const miss = pos.missions
  await scrollTo(page, miss); await settle(page, 800)
  const tabs = await page.getByRole('tab').all()
  for (let i = 0; i < tabs.length; i++) {
    await tabs[i].click(); await settle(page, 1500)
    await page.screenshot({ path: `${OUT}/shots/${vp.name}-${theme}-mission${i + 1}.png` })
  }
  report.push({ vp: vp.name, theme, dataTheme: th, logs })
  await context.close()
}
console.log(JSON.stringify(report, null, 1))
await browser.close()
