import { chromium, newPage } from './harness.mjs'
import { writeFileSync } from 'node:fs'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/ux/shots'
const browser = await chromium.launch()
const out = {}
const { context, page, logs } = await newPage(browser, { width: 390, height: 844, theme: 'dark', scenario: 'ok', touch: true })
await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
await page.waitForTimeout(1800)
const geo = await page.evaluate(() => {
  const top = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY)
  const h = (id) => Math.round(document.getElementById(id).getBoundingClientRect().height)
  return { vh: innerHeight, doc: document.documentElement.scrollHeight, orbitTop: top('orbit'), orbitH: h('orbit'), teleTop: top('telemetry'), teleH: h('telemetry'), missTop: top('missions'), missH: h('missions'), footerH: Math.round(document.querySelector('footer').getBoundingClientRect().height), hasHScroll: document.documentElement.scrollWidth > innerWidth, viewportMeta: document.querySelector('meta[name=viewport]')?.content }
})
out.geo = geo
console.log('geo', JSON.stringify(geo))
const span = geo.orbitH - geo.vh
const px = (p) => Math.round(geo.orbitTop + p * span)
const W = [[0.04, 0.12, 0.26, 0.34], [0.38, 0.46, 0.6, 0.68], [0.72, 0.8, 0.94, 0.98]]
console.log('phone stage hold px:', Math.round((W[0][2] - W[0][1]) * span), 'whole stage', Math.round((W[0][3] - W[0][0]) * span), 'track travel', span, 'screens to telemetry', (geo.teleTop / geo.vh).toFixed(1), 'doc screens', (geo.doc / geo.vh).toFixed(1))
// A. screenshots
const marks = { top: 0, hero60: 500, s1: px(0.19), s2: px(0.53), s3: px(0.87), tele: geo.teleTop - 56, tele2: geo.teleTop + 800, tele3: geo.teleTop + 1500, tele4: geo.teleTop + 2300, tele5: geo.teleTop + 3000, miss: geo.missTop }
for (const [k, y] of Object.entries(marks)) {
  await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
  await page.waitForTimeout(1600)
  await page.screenshot({ path: `${OUT}/m-${k}.png` })
}
// B. Tap-target audit, whole page (scroll through so Rise scale settles)
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
const small = []
const seen = new Set()
for (let y = 0; y < geo.doc; y += 500) {
  await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
  await page.waitForTimeout(700)
  const r = await page.evaluate(() => {
    const res = []
    for (const e of document.querySelectorAll('a[href], button, [role=tab], summary, input, select, [tabindex]:not([tabindex="-1"])')) {
      const cs = getComputedStyle(e)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      if (e.closest('.sr-only')) continue
      const b = e.getBoundingClientRect()
      if (b.width === 0 || b.height === 0) continue
      const name = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
      res.push({ name, tag: e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.left), y: Math.round(b.top) })
    }
    return res
  })
  for (const e of r) { const k = e.name + e.tag; if (seen.has(k)) continue; seen.add(k); small.push(e) }
}
const under = small.filter((e) => e.w < 44 || e.h < 44)
out.targets = { total: small.length, under44: under }
console.log('targets total', small.length, 'under 44 in a dimension:', under.length)
for (const e of under) console.log('  ', JSON.stringify(e))
// C. hover-only CSS (unconditioned :hover rules)
const hov = await page.evaluate(() => {
  const unconditioned = [], conditioned = []
  const walk = (rules, cond) => { for (const r of rules) { if (r.cssRules && r.conditionText !== undefined) { walk(r.cssRules, cond || /hover:\s*hover/.test(r.conditionText)); continue } if (r.selectorText && /:hover/.test(r.selectorText)) (cond ? conditioned : unconditioned).push(r.selectorText.slice(0, 60) + ' { ' + r.style.cssText.slice(0, 60) + ' }') } }
  for (const s of document.styleSheets) { try { walk(s.cssRules, false) } catch {} }
  return { unconditioned, conditioned }
})
out.hover = hov
console.log('hover rules unconditioned', hov.unconditioned.length, JSON.stringify(hov.unconditioned.slice(0, 12)), 'conditioned', hov.conditioned.length)
// D. Mobile menu
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
await page.waitForTimeout(600)
await page.tap('button[aria-label="Open section menu"]')
await page.waitForTimeout(500)
await page.screenshot({ path: `${OUT}/m-menu.png` })
const menuItems = await page.evaluate(() => [...document.querySelectorAll('#section-menu a')].map((a) => { const b = a.getBoundingClientRect(); return [a.textContent, Math.round(b.width), Math.round(b.height)] }))
out.menuItems = menuItems
await page.tap('#section-menu a[href="#telemetry"]')
await page.waitForTimeout(2200)
out.menuLanding = await page.evaluate(() => ({ y: Math.round(scrollY), top: Math.round(document.getElementById('telemetry').getBoundingClientRect().top), menuOpen: !!document.getElementById('section-menu') }))
console.log('menu items', JSON.stringify(menuItems), 'landing', JSON.stringify(out.menuLanding))
// E. Term popover by tap, status popover by tap
await page.evaluate(() => scrollTo({ top: document.getElementById('telemetry').getBoundingClientRect().top + scrollY + 1450, behavior: 'instant' }))
await page.waitForTimeout(1500)
const ld = page.locator('button.term', { hasText: 'LD' }).first()
const ldBox = await ld.boundingBox()
console.log('LD box', JSON.stringify(ldBox))
await ld.scrollIntoViewIfNeeded()
await page.waitForTimeout(800)
await ld.tap()
await page.waitForTimeout(500)
const pop = await page.evaluate(() => { const p = document.querySelector('.popover'); if (!p) return null; const b = p.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), text: p.textContent.slice(0, 120), vw: innerWidth, vh: innerHeight } })
out.termPopover = pop
console.log('LD popover', JSON.stringify(pop))
await page.screenshot({ path: `${OUT}/m-term.png` })
// tap with a ~10px sloppy offset to the left of 'LD' (typical thumb error) to see if it still hits
await page.tap('body', { position: { x: 5, y: 300 } })
await page.waitForTimeout(300)
const ldBox2 = await ld.boundingBox()
let miss = []
for (const dx of [-12, -8, 8, 12, 20]) {
  await page.touchscreen.tap(ldBox2.x + ldBox2.width / 2 + dx, ldBox2.y + ldBox2.height / 2)
  await page.waitForTimeout(250)
  miss.push([dx, !!(await page.$('.popover'))])
  await page.tap('body', { position: { x: 5, y: 300 } }); await page.waitForTimeout(250)
}
out.termMisTap = miss
console.log('LD tap offset hits popover? [dx(px), opened]', JSON.stringify(miss))
// F. status dot
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(600)
await page.tap('button[aria-label^="Data status"]'); await page.waitForTimeout(500)
await page.screenshot({ path: `${OUT}/m-status.png`, clip: { x: 0, y: 0, width: 390, height: 400 } })
const sp = await page.evaluate(() => { const p = document.querySelector('.popover'); if (!p) return null; const b = p.getBoundingClientRect(); return { x: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), text: p.textContent.slice(0, 200) } })
console.log('status popover', JSON.stringify(sp))
out.statusPopover = sp
await page.tap('body', { position: { x: 5, y: 600 } })
// G. mission tabs
await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), geo.missTop); await page.waitForTimeout(1500)
const tabs = await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].map((t) => { const b = t.getBoundingClientRect(); return [t.textContent, Math.round(b.width), Math.round(b.height), Math.round(b.top)] }))
console.log('tabs', JSON.stringify(tabs)); out.tabs = tabs
for (const name of ['Perseverance', 'James Webb']) {
  await page.tap(`[role=tab]:has-text("${name}")`)
  await page.waitForTimeout(1400)
  await page.screenshot({ path: `${OUT}/m-miss-${name.replace(' ', '')}.png` })
}
console.log('console', JSON.stringify(logs.slice(0, 5)))
writeFileSync('m1.json', JSON.stringify(out, null, 1))
await browser.close()
