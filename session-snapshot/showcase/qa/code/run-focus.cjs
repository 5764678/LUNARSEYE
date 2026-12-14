// Keyboard walk: every Tab stop, whether it is visible/opaque/in the viewport, ring style, scroll jump.
const { chromium } = require('playwright')
const fs = require('fs')
const URL = 'http://127.0.0.1:4417/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/'

const describeFocus = () => {
  const e = document.activeElement
  if (!e || e === document.body) return null
  const r = e.getBoundingClientRect()
  let op = 1
  for (let n = e; n && n.nodeType === 1; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity)
  const cs = getComputedStyle(e)
  const vh = window.innerHeight
  const name = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 40)
  return {
    tag: e.tagName.toLowerCase() + (e.getAttribute('role') ? `[${e.getAttribute('role')}]` : ''),
    name,
    href: e.getAttribute('href') || '',
    top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height),
    inView: r.bottom > 0 && r.top < vh && r.right > 0 && r.left < innerWidth,
    effOpacity: Math.round(op * 100) / 100,
    outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
    covered: (() => { const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2)); const t = document.elementFromPoint(x, y); return t && !(e.contains(t) || t.contains(e)) ? (t.tagName.toLowerCase() + '.' + String(t.className).slice(0, 30)) : '' })(),
    scrollY: Math.round(window.scrollY),
  }
}

async function walk(browser, name, ctxOpts, reduced) {
  const ctx = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference', ...ctxOpts })
  const page = await ctx.newPage()
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.addInitScript(() => { try { localStorage.setItem('orbital-theme', 'dark') } catch {} })
  await page.goto(URL, { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const stops = []
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab')
    // wait until smooth scroll has stopped and springs have had time to settle
    let prev = -1, stable = 0
    for (let k = 0; k < 60 && stable < 4; k++) { await page.waitForTimeout(100); const y = await page.evaluate(() => window.scrollY); stable = y === prev ? stable + 1 : 0; prev = y }
    await page.waitForTimeout(700)
    const d = await page.evaluate(describeFocus)
    if (!d) { stops.push({ i, none: true }); break }
    stops.push({ i, ...d })
    if (d.name.startsWith('Back to top') ) { /* footer reached */ }
  }
  fs.writeFileSync(OUT + `focus-${name}${reduced ? '-reduced' : ''}.json`, JSON.stringify(stops, null, 1))
  console.log(`\n=== ${name}${reduced ? ' reduced-motion' : ''}: ${stops.length} stops`)
  for (const s of stops) {
    const flag = []
    if (!s.inView) flag.push('OFFSCREEN')
    if (s.effOpacity < 0.6) flag.push('LOW-OPACITY ' + s.effOpacity)
    if (s.covered) flag.push('COVERED-BY ' + s.covered)
    if (/none/.test(s.outline) ) flag.push('NO-OUTLINE')
    console.log(String(s.i).padStart(2), (s.tag + ' ' + s.name).padEnd(52), `y=${s.top}..${s.bottom} sy=${s.scrollY}`, flag.join(' '))
  }
  await ctx.close()
}

;(async () => {
  const browser = await chromium.launch()
  await walk(browser, 'desktop1366', { viewport: { width: 1366, height: 768 } }, false)
  await walk(browser, 'desktop1366', { viewport: { width: 1366, height: 768 } }, true)
  await walk(browser, 'mobile390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, false)
  await browser.close()
})()
