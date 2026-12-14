// For each scene: collect visible text/icon elements (computed fg + opacity chain + rect), then screenshot with all text transparent (bg only).
import { chromium, newPage, settle, scrollTo, VPS, THEMES, OUT } from './common.mjs'
import { writeFileSync } from 'node:fs'

const COLLECT = () => {
  const out = []
  const hdr = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1] }
  const chain = (el) => {
    let o = 1; let n = el
    while (n && n.nodeType === 1) { const cs = getComputedStyle(n); o *= parseFloat(cs.opacity); if (cs.visibility === 'hidden' || cs.display === 'none') return 0; n = n.parentElement }
    return o
  }
  const inHeader = (el) => !!el.closest('.site-header')
  const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; if (el.classList.length) s += '.' + [...el.classList].slice(0, 3).join('.'); return s }
  const push = (el, rect, kind, text) => {
    if (rect.width < 3 || rect.height < 3) return
    if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) return
    if (!inHeader(el) && rect.top < hdr - 1) return // under the header
    const cs = getComputedStyle(el)
    const col = parse(kind === 'icon' ? (cs.stroke !== 'none' && cs.stroke.startsWith('rgb') ? cs.stroke : cs.color) : cs.color)
    if (!col) return
    const op = chain(el)
    if (op < 0.02) return
    out.push({ kind, text: (text || '').trim().slice(0, 60), sel: sel(el), parent: sel(el.parentElement), rect: [rect.left, rect.top, rect.width, rect.height], color: col, opacity: op, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight) || 400, header: inHeader(el) })
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim()
    if (!t) continue
    const el = n.parentElement
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue
    const r = document.createRange(); r.selectNodeContents(n)
    const rects = [...r.getClientRects()]
    const rect = rects.length ? rects.reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }), { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 }) : null
    if (!rect) continue
    push(el, { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.right - rect.left, height: rect.bottom - rect.top }, 'text', t)
  }
  document.querySelectorAll('svg').forEach((s) => { if (s.closest('[aria-hidden="true"]') && !s.closest('button,a')) { /* decorative still measured */ } const r = s.getBoundingClientRect(); push(s, r, 'icon', s.getAttribute('class') || 'svg') })
  return out
}

const browser = await chromium.launch()
const index = []
for (const vp of VPS) for (const theme of THEMES) {
  const { context, page } = await newPage(browser, { width: vp.width, height: vp.height, theme, dpr: 1, touch: vp.touch })
  await page.goto(process.env.BASE_URL, { waitUntil: 'load' }); await settle(page, 1800)
  const g = await page.evaluate(() => {
    const top = (id) => document.getElementById(id).getBoundingClientRect().top + scrollY
    const h = (id) => document.getElementById(id).getBoundingClientRect().height
    return { vh: innerHeight, orbitTop: top('orbit'), orbitSpan: h('orbit') - innerHeight, teleTop: top('telemetry'), teleH: h('telemetry'), missTop: top('missions'), missH: h('missions'), max: document.documentElement.scrollHeight - innerHeight }
  })
  const scenes = []
  scenes.push(['hero0', 0])
  for (const p of [0.19, 0.53, 0.87]) scenes.push([`p${Math.round(p * 100)}`, Math.round(g.orbitTop + g.orbitSpan * p)])
  for (let y = g.teleTop - 56, i = 1; y < g.teleTop + g.teleH - g.vh * 0.2; y += g.vh * 0.62, i++) scenes.push([`tele${i}`, Math.round(y)])
  scenes.push(['m', Math.round(g.missTop + g.missH / 2 - g.vh / 2)])
  scenes.push(['end', g.max])
  for (const [name, y] of scenes) {
    await scrollTo(page, y); await settle(page, 1900)
    const tabs = name === 'm' ? [1, 2, 3] : [0]
    for (const tabIdx of tabs) {
      if (name === 'm') { await page.getByRole('tab').nth(tabIdx - 1).click(); await settle(page, 1700) }
      const sc = name === 'm' ? `m${tabIdx}` : name
      const items = await page.evaluate(COLLECT)
      await page.screenshot({ path: `${OUT}/tx/${vp.name}-${theme}-${sc}-A.png` })
      await page.evaluate(() => {
        document.querySelectorAll('*').forEach((e) => { e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); e.style.setProperty('text-decoration-color', 'transparent', 'important') })
        document.querySelectorAll('svg, svg *').forEach((e) => { e.style.setProperty('stroke', 'transparent', 'important'); e.style.setProperty('fill', 'transparent', 'important') })
      })
      await settle(page, 150)
      await page.screenshot({ path: `${OUT}/tx/${vp.name}-${theme}-${sc}-C.png` })
      await page.evaluate(() => {
        document.querySelectorAll('*').forEach((e) => { e.style.removeProperty('color'); e.style.removeProperty('-webkit-text-fill-color'); e.style.removeProperty('text-decoration-color'); e.style.removeProperty('stroke'); e.style.removeProperty('fill') })
      })
      await settle(page, 150)
      writeFileSync(`${OUT}/tx/${vp.name}-${theme}-${sc}.json`, JSON.stringify(items))
      index.push({ key: `${vp.name}-${theme}-${sc}`, n: items.length })
    }
  }
  await context.close()
}
writeFileSync(`${OUT}/tx/index.json`, JSON.stringify(index, null, 1))
console.log(index.map((i) => `${i.key}:${i.n}`).join(' '))
await browser.close()
