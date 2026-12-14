import { chromium, newPage, settle, scrollTo, positions, BASE, OUT } from './common.mjs'
const browser = await chromium.launch()
for (const theme of ['dark', 'light']) {
  { // desktop: status popover + term popover
    const { context, page } = await newPage(browser, { width: 1440, height: 900, theme })
    await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
    const pos = await positions(page)
    await page.locator('header button[aria-expanded]').first().click().catch(() => {})
    await settle(page, 500)
    await page.screenshot({ path: `${OUT}/pop/d1440-${theme}-status.png`, clip: { x: 700, y: 0, width: 740, height: 420 } })
    await page.keyboard.press('Escape')
    await scrollTo(page, pos.tele2); await settle(page, 1800)
    await page.locator('button.term').first().click(); await settle(page, 600)
    await page.screenshot({ path: `${OUT}/pop/d1440-${theme}-term.png` })
    await context.close()
  }
  { // mobile: menu
    const { context, page } = await newPage(browser, { width: 390, height: 844, theme, touch: true })
    await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
    await page.getByRole('button', { name: 'Open section menu' }).click(); await settle(page, 600)
    await page.screenshot({ path: `${OUT}/pop/m390-${theme}-menu.png`, clip: { x: 0, y: 0, width: 390, height: 420 } })
    await context.close()
  }
}
await browser.close()
