import { chromium, newPage, settle, scrollTo, positions, BASE, OUT } from './common.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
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


const bright = readFileSync(`${OUT}/fixtures/bright.jpg`)
const browser = await chromium.launch()
for (const [vpn, width, height, touch] of [['d1440', 1440, 900, false], ['m390', 390, 844, true]]) for (const theme of ['dark', 'light']) {
  const { context, page } = await newPage(browser, { width, height, theme, touch })
  await context.route('https://apod.nasa.gov/apod/image/**', (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: bright }))
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1800)
  const pos = await positions(page)
  // scroll so the APOD card's upper third sits under the header
  const y = await page.evaluate(() => { const c = document.querySelector('#apod-title').closest('article'); return Math.round(c.getBoundingClientRect().top + scrollY - 60) })
  await scrollTo(page, y); await settle(page, 2200)
  const items = (await page.evaluate(COLLECT)).filter((i) => !i.header)
  await page.screenshot({ path: `${OUT}/tx3/${vpn}-${theme}-A.png` })
  await page.evaluate(() => {
    document.querySelectorAll('*').forEach((e) => { e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important') })
    document.querySelectorAll('svg, svg *').forEach((e) => { e.style.setProperty('stroke', 'transparent', 'important'); e.style.setProperty('fill', 'transparent', 'important') })
  })
  await settle(page, 200)
  await page.screenshot({ path: `${OUT}/tx3/${vpn}-${theme}-C.png` })
  writeFileSync(`${OUT}/tx3/${vpn}-${theme}.json`, JSON.stringify(items))
  await context.close()
}
await browser.close()
