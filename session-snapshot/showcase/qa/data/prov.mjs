import { chromium, mkPage, gotoTele } from './lib.mjs'
const b = await chromium.launch()
const out = {}
const labels = ['Reference', 'Modelled', 'Live · just now', 'Live · 1 min ago', 'Live · 59 min ago', 'Live · 23 h ago', 'Cached · 59 min ago', 'Cached · 47 h ago', 'Cached · 5 h ago']
for (const w of [320, 340, 360, 390, 768, 1024]) {
  const { page, context } = await mkPage(b, { width: w, height: 800 })
  await page.goto('http://127.0.0.1:4391/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await gotoTele(page, { settleMs: 400 })
  const res = await page.evaluate((labels) => {
    const rows = {}
    for (const id of ['neo-label', 'iss-label', 'rover-label']) {
      const art = document.querySelector(`article[aria-labelledby="${id}"]`)
      const h3 = art.querySelector('h3')
      const prov = art.querySelector('.micro.inline-flex')
      const header = h3.parentElement
      rows[id] = { h3Lines: Math.round(h3.getBoundingClientRect().height / parseFloat(getComputedStyle(h3).lineHeight)), base: header.offsetHeight, byLabel: {} }
      if (!prov) continue
      const tn = [...prov.childNodes].find((n) => n.nodeType === 3)
      const orig = tn.textContent
      for (const l of labels) {
        tn.textContent = l
        rows[id].byLabel[l] = { header: header.offsetHeight, card: art.offsetHeight, h3Lines: Math.round(h3.getBoundingClientRect().height / parseFloat(getComputedStyle(h3).lineHeight)) }
      }
      tn.textContent = orig
    }
    return rows
  }, labels)
  const interesting = {}
  for (const [id, r] of Object.entries(res)) {
    const heights = new Set(Object.values(r.byLabel).map((x) => x.header))
    const cards = new Set(Object.values(r.byLabel).map((x) => x.card))
    interesting[id] = { headerHeights: [...heights], cardHeights: [...cards], worst: Object.entries(r.byLabel).filter(([, v]) => v.header !== Math.min(...heights)).map(([k, v]) => `${k}: header ${v.header}, h3 lines ${v.h3Lines}`) }
  }
  out[w] = interesting
  await context.close()
}
console.log(JSON.stringify(out, null, 1))
await b.close()
