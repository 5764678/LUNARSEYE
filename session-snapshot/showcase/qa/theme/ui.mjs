import { chromium, newPage, settle, scrollTo, positions, BASE, OUT } from './common.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
for (const theme of ['dark', 'light']) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme })
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const pos = await positions(page)
  const grab = async (name, y, sels) => {
    await scrollTo(page, y); await settle(page, 1900)
    const rects = await page.evaluate((sels) => sels.map(([label, sel, idx]) => { const els = [...document.querySelectorAll(sel)]; const el = els[idx || 0]; if (!el) return [label, null]; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return [label, [r.left, r.top, r.width, r.height], cs.backgroundColor, cs.borderTopColor] }), sels)
    await page.screenshot({ path: `${OUT}/ui/${theme}-${name}.png` })
    out[`${theme}-${name}`] = rects
  }
  await grab('p53', pos.s2, [['tick-track-unfilled', '.h-\\[3px\\]', 2], ['tick-track-mid', '.h-\\[3px\\]', 1]])
  await grab('hdr', 0, [['toggle-pill', 'header span.relative.block.h-9', 0], ['header', '.site-header', 0]])
  await grab('tele', pos.tele2, [['bento-card-iss', 'article.bento-card', 1], ['bento-card-neo', 'article.bento-card', 0]])
  await grab('m', pos.missions, [['mission-tabs', '[role=tablist]', 0]])
  await context.close()
}
writeFileSync(`${OUT}/ui/rects.json`, JSON.stringify(out, null, 1))
await browser.close()
