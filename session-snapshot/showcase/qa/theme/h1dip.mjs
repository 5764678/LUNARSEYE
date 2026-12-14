import { chromium, newPage, settle, BASE } from './common.mjs'
const browser = await chromium.launch()
for (const from of ['dark', 'light']) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme: from })
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const s = await page.evaluate(() => new Promise((resolve) => {
    const rgb = (x) => x.match(/[\d.]+/g).slice(0, 3).map(Number)
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
    const h1 = document.querySelector('#hero-title'), lede = document.querySelector('.hero-sub')
    const out = []; let t0 = null
    const tick = () => {
      const t = performance.now()
      if (t0 === null) { t0 = t; document.querySelector('[role=switch]').click() }
      const bg = rgb(getComputedStyle(document.body).backgroundColor)
      out.push({ t: Math.round(t - t0), h1: +cr(rgb(getComputedStyle(h1).color), bg).toFixed(2), lede: +cr(rgb(getComputedStyle(lede).color), bg).toFixed(2) })
      if (t - t0 < 900) requestAnimationFrame(tick); else resolve(out)
    }
    requestAnimationFrame(tick)
  }))
  const win = (k, th) => { const a = s.filter((r) => r[k] < th); return a.length ? `${a[0].t}-${a[a.length - 1].t} ms` : 'none' }
  console.log(from, '->', from === 'dark' ? 'light' : 'dark', '| h1 <3:1', win('h1', 3), '(min', Math.min(...s.map((r) => r.h1)), ') | h1 <1.5:1', win('h1', 1.5), '| lede <3:1', win('lede', 3), '(min', Math.min(...s.map((r) => r.lede)), ')')
  await context.close()
}
await browser.close()
