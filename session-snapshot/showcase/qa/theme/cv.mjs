// Captures: canvas RGBA (getImageData, non-premultiplied) + background-only screenshot (canvas, main, header, footer hidden)
import { chromium, newPage, settle, scrollTo, VPS, THEMES, OUT } from './common.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const meta = []
const POS = [
  ['hero0', 'hero', 0], ['hero30', 'hero', 0.3], ['hero60', 'hero', 0.6],
  ['p03', 'orbit', 0.03], ['p19', 'orbit', 0.19], ['p34', 'orbit', 0.34], ['p53', 'orbit', 0.53], ['p68', 'orbit', 0.68], ['p87', 'orbit', 0.87],
  ['m1', 'missions', 1], ['m2', 'missions', 2], ['m3', 'missions', 3],
]
for (const vp of VPS) for (const theme of THEMES) {
  const { context, page } = await newPage(browser, { width: vp.width, height: vp.height, theme, dpr: 1, touch: vp.touch })
  await page.goto(process.env.BASE_URL, { waitUntil: 'load' }); await settle(page, 1500)
  const g = await page.evaluate(() => {
    const vh = innerHeight
    const top = (id) => document.getElementById(id).getBoundingClientRect().top + scrollY
    const h = (id) => document.getElementById(id).getBoundingClientRect().height
    return { vh, orbitTop: top('orbit'), orbitSpan: h('orbit') - vh, missTop: top('missions'), missH: h('missions') }
  })
  for (const [name, kind, v] of POS) {
    let y = 0
    if (kind === 'hero') y = Math.round(g.vh * v)
    else if (kind === 'orbit') y = Math.round(g.orbitTop + g.orbitSpan * v)
    else y = Math.round(g.missTop + g.missH / 2 - g.vh / 2)
    await scrollTo(page, y); await settle(page, 1000)
    if (kind === 'missions') {
      await page.getByRole('tab').nth(v - 1).click(); await settle(page, 1800)
    } else await settle(page, 700)
    await page.evaluate(() => document.querySelectorAll('main,.site-header,footer,.skip-link').forEach(e => e.style.setProperty('visibility', 'hidden', 'important')))
    await settle(page, 300)
    const cap = await page.evaluate(() => {
      const c = document.querySelector('canvas.scene-canvas')
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(0, 0, c.width, c.height)
      let bin = ''
      const u8 = new Uint8Array(d.data.buffer)
      const chunk = 0x8000
      for (let i = 0; i < u8.length; i += chunk) bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk))
      const r = c.getBoundingClientRect()
      return { w: c.width, h: c.height, css: [r.width, r.height], b64: btoa(bin), theme: document.documentElement.dataset.theme }
    })
    const key = `${vp.name}-${theme}-${name}`
    writeFileSync(`${OUT}/cv/${key}.rgba`, Buffer.from(cap.b64, 'base64'))
    // A: composite of canvas+glow+body, B: glow+body only
    await page.screenshot({ path: `${OUT}/cv/${key}-A.png` })
    await page.evaluate(() => document.querySelector('canvas.scene-canvas').style.setProperty('visibility', 'hidden', 'important'))
    await settle(page, 200)
    await page.screenshot({ path: `${OUT}/cv/${key}-B.png` })
    meta.push({ key, w: cap.w, h: cap.h, css: cap.css, theme: cap.theme })
    await page.evaluate(() => document.querySelectorAll('main,.site-header,footer,.skip-link,canvas.scene-canvas').forEach(e => e.style.removeProperty('visibility')))
  }
  await context.close()
}
writeFileSync(`${OUT}/cv/meta.json`, JSON.stringify(meta, null, 1))
console.log(meta.length, 'captures; sample', JSON.stringify(meta[0]))
await browser.close()
