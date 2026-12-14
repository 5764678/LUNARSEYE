import { chromium, newPage } from './harness.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const out = {}
for (const [name, vp, touch] of [['desktop', [1366, 768], false], ['phone', [390, 844], true]]) {
  const { page } = await newPage(browser, { width: vp[0], height: vp[1], theme: 'dark', scenario: 'ok', touch })
  await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  // scroll through whole page so counters reveal
  const H = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < H; y += 400) { await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y); await page.waitForTimeout(60) }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(1000)
  const r = await page.evaluate(() => {
    const vis = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' }
    const items = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim()
      if (!t) continue
      const el = n.parentElement
      if (!el || el.closest('.sr-only, script, style, noscript')) continue
      if (!vis(el)) continue
      const cs = getComputedStyle(el)
      items.push({ t: t.slice(0, 60), fs: +parseFloat(cs.fontSize).toFixed(1), fam: cs.fontFamily.split(',')[0].replace(/"/g, ''), aria: !!el.closest('[aria-hidden="true"]'), inTerm: !!el.closest('button.term'), cls: el.className.toString().slice(0, 40), fw: cs.fontWeight, upper: cs.textTransform === 'uppercase', ls: cs.letterSpacing })
    }
    const bySize = {}
    for (const i of items) { const k = Math.round(i.fs); (bySize[k] ??= []).push(i.t) }
    const sizes = Object.fromEntries(Object.entries(bySize).sort((a, b) => a[0] - b[0]).map(([k, v]) => [k, { n: v.length, ex: v.slice(0, 3) }]))
    // acronyms / jargon outside Term
    const jargon = /\b(LD|L2|LEO|NEOs?|PHA|UTC|DSN|AU|au|MEDA|MOXIE|SHERLOC|PIXL|RIMFAX|SuperCam|Mastcam-Z|NeoWs|APOD|CNEOS|Sol|JWST|Lagrange|magnetosphere|heliosphere|telemetry|latency|inclination|apogee|perigee|flux|coronal)\b/i
    const unexplained = []
    for (const i of items) { const m = i.t.match(jargon); if (m && !i.inTerm) unexplained.push(`${m[0]} :: ${i.t}`) }
    // truncated elements
    const trunc = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map((e) => e.textContent.trim().slice(0, 50))
    const clamp = [...document.querySelectorAll('.line-clamp-3')].map((e) => ({ clamped: e.scrollHeight > e.clientHeight + 1, text: e.textContent.slice(0, 40) }))
    // left edges of key text blocks
    const left = (sel) => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().left) : null }
    const edges = { logo: left('header a'), heroH1: left('#hero-title'), bentoH2: left('#telemetry-title'), bentoCard: left('#telemetry .grid > div'), missionInner: left('.mission-inner'), missionName: left('.mission-name'), missionLabel: left('.mission-inner .micro'), calloutTitle: left('.callout-title'), footerH: (() => { const e = document.querySelector('footer h2, footer h3, footer p'); return e ? Math.round(e.getBoundingClientRect().left) : null })() }
    const titles = [...document.querySelectorAll('[title]')].map((e) => e.getAttribute('title'))
    const termBtns = [...document.querySelectorAll('button.term')].map((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { t: b.textContent, w: Math.round(r.width), h: Math.round(r.height), deco: cs.textDecorationLine + ' ' + cs.textDecorationStyle + ' ' + cs.textDecorationThickness, color: cs.color } })
    const h1 = document.querySelector('h1'); const h2s = [...document.querySelectorAll('h2')].map((h) => [h.textContent.slice(0, 30), Math.round(parseFloat(getComputedStyle(h).fontSize))])
    const mic = document.querySelector('.micro'); const mcs = getComputedStyle(mic)
    return { sizes, unexplained, trunc, clamp, edges, titles, termBtns, h1: Math.round(parseFloat(getComputedStyle(h1).fontSize)), h1ls: getComputedStyle(h1).letterSpacing, h2s, micro: { fs: mcs.fontSize, ls: mcs.letterSpacing, fam: mcs.fontFamily.slice(0, 40), color: mcs.color }, hasClock: (() => { const c = [...document.querySelectorAll('header [aria-hidden="true"]')].find((e) => /UTC/.test(e.textContent)); return !!c && getComputedStyle(c).display !== 'none' && c.getBoundingClientRect().width > 0 })(), docH: document.documentElement.scrollHeight }
  })
  out[name] = r
  console.log('=====', name)
  console.log('font sizes px:', JSON.stringify(r.sizes))
  console.log('unexplained jargon outside Term:', JSON.stringify(r.unexplained))
  console.log('truncated:', JSON.stringify(r.trunc), 'clamp:', JSON.stringify(r.clamp))
  console.log('left edges:', JSON.stringify(r.edges))
  console.log('[title] attrs:', JSON.stringify(r.titles))
  console.log('term buttons:', JSON.stringify(r.termBtns))
  console.log('h1', r.h1, r.h1ls, 'h2s', JSON.stringify(r.h2s), 'micro', JSON.stringify(r.micro), 'clockVisible', r.hasClock, 'docH', r.docH)
  await page.context().close()
}
writeFileSync('d4.json', JSON.stringify(out, null, 1))
await browser.close()
