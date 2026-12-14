import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
const browser = await chromium.launch()
const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark' })
await page.goto(process.env.BASE_URL, { waitUntil: 'load' })
await sleep(page, 1500)
const geo = await page.evaluate(() => { const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky'); return { top0: t.getBoundingClientRect().top + scrollY, span: t.offsetHeight - s.offsetHeight } })
for (const p of [0.18, 0.51, 0.835]) {
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), geo.top0 + geo.span * p)
  await sleep(page, 1500)
  const r = await page.evaluate(() => {
    const out = []
    for (const c of document.querySelectorAll('.stage-sticky .callout')) {
      if (Number(getComputedStyle(c).opacity) < 0.5) continue
      for (const s of ['.micro', '.callout-title', '.callout-big', '.callout-label', '.callout-body']) {
        const el = c.querySelector(s); if (!el) continue
        const rg = document.createRange(); rg.selectNodeContents(el)
        const rs = [...rg.getClientRects()].filter((q) => q.width > 0.5)
        const bb = el.getBoundingClientRect()
        out.push({ s, text: el.textContent.slice(0, 25), rangeTop: Math.min(...rs.map((q) => q.top)).toFixed(1), rangeBot: Math.max(...rs.map((q) => q.bottom)).toFixed(1), boxTop: bb.top.toFixed(1), boxBot: bb.bottom.toFixed(1), lh: getComputedStyle(el).lineHeight, fs: getComputedStyle(el).fontSize, disp: getComputedStyle(el).display })
      }
    }
    return out
  })
  console.log(p); r.forEach((x) => console.log(JSON.stringify(x)))
}
await browser.close()
