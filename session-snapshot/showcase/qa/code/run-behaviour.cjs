// Reduced-motion path, live toggle robustness, keyboard widgets, popover focus return.
const { chromium } = require('playwright')
const URL = 'http://127.0.0.1:4417/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/'

;(async () => {
  const browser = await chromium.launch()

  // ---------- 1. reduced motion: structure + nothing scroll-linked + CSS animations capped
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    const logs = []
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_FAILED/.test(m.text())) logs.push(m.text()) })
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForTimeout(1200)
    const snap = () => page.evaluate(() => {
      const q = (s) => document.querySelector(s)
      const style = (e) => (e ? e.getAttribute('style') || '' : 'MISSING')
      return {
        sticky: !!q('.stage-sticky'),
        trackH: Math.round(q('#orbit').getBoundingClientRect().height),
        heroInner: style(q('#mission > div')),
        heroCue: style(q('#mission > a')),
        riseWrappers: [...document.querySelectorAll('#telemetry .relative > div, #telemetry [class*="col-span"]')].slice(0, 4).map((e) => style(e)),
        canvasAnim: document.getAnimations().map((a) => (a.effect && a.effect.target ? a.effect.target.className : '?') + ' ' + a.playState).slice(0, 8),
        glowOpacities: [...document.querySelectorAll('.glow-layer .glow')].map((e) => style(e)),
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
        numbers: [...document.querySelectorAll('.tnum')].slice(0, 3).map((e) => e.textContent),
      }
    })
    const a = await snap()
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }))
    await page.waitForTimeout(800)
    const b = await snap()
    await page.evaluate(() => window.scrollTo({ top: 3300, behavior: 'instant' }))
    await page.waitForTimeout(800)
    const c = await snap()
    console.log('REDUCED sticky stage present:', a.sticky, ' orbit section height', a.trackH, ' scroll-behavior', a.scrollBehavior)
    console.log('REDUCED hero inline style at 0/1500/3300:', JSON.stringify([a.heroInner, b.heroInner, c.heroInner]))
    console.log('REDUCED hero cue inline style:', JSON.stringify([a.heroCue, c.heroCue]))
    console.log('REDUCED rise wrappers inline style @3300:', JSON.stringify(c.riseWrappers))
    console.log('REDUCED glow layers inline style:', JSON.stringify(a.glowOpacities), '=>', JSON.stringify(c.glowOpacities))
    console.log('REDUCED running web animations at top:', JSON.stringify(a.canvasAnim))
    console.log('REDUCED console issues:', logs.length, logs.slice(0, 3))
    await page.screenshot({ path: OUT + 'reduced-top.png' })
    await page.evaluate(() => document.getElementById('orbit').scrollIntoView({ behavior: 'instant' }))
    await page.waitForTimeout(600)
    await page.screenshot({ path: OUT + 'reduced-orbit.png' })
    await ctx.close()
  }

  // ---------- 2. live toggle of reduced motion: does the pinned scrub keep working after normal -> reduce -> normal?
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const logs = []
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) logs.push(m.text()) })
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForTimeout(1000)
    const calloutOpacity = () => page.evaluate(() => [...document.querySelectorAll('.callout')].map((e) => Math.round(parseFloat(getComputedStyle(e).opacity) * 100) / 100))
    const goto = async (frac) => { await page.evaluate((f) => { const t = document.getElementById('orbit'); const top = t.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: top + f * (t.offsetHeight - innerHeight), behavior: 'instant' }) }, frac); await page.waitForTimeout(2500) }
    await goto(0.19)
    const before = await calloutOpacity()
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(800)
    const reducedHasStatic = await page.evaluate(() => ({ sticky: !!document.querySelector('.stage-sticky'), cards: document.querySelectorAll('#orbit ol > li').length }))
    await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(800)
    await goto(0.53)
    const mid = await calloutOpacity()
    await goto(0.87)
    const late = await calloutOpacity()
    console.log('TOGGLE callout opacities @0.19 (before):', JSON.stringify(before), ' @0.53 (after reduce->normal):', JSON.stringify(mid), ' @0.87:', JSON.stringify(late))
    console.log('TOGGLE static render while reduced:', JSON.stringify(reducedHasStatic), ' errors:', logs.length, logs.slice(0, 2))
    await ctx.close()
  }

  // ---------- 3. keyboard widgets
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.addInitScript(() => { try { localStorage.setItem('orbital-theme', 'dark') } catch {} })
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    // theme switch via keyboard
    await page.focus('header [role=switch]')
    await page.keyboard.press('Space'); await page.waitForTimeout(700)
    const t1 = await page.evaluate(() => ({ attr: document.documentElement.dataset.theme, checked: document.querySelector('header [role=switch]').getAttribute('aria-checked'), ls: localStorage.getItem('orbital-theme'), meta: document.querySelector('meta[name=theme-color]').content }))
    await page.keyboard.press('Enter'); await page.waitForTimeout(700)
    const t2 = await page.evaluate(() => document.documentElement.dataset.theme)
    console.log('THEME space ->', JSON.stringify(t1), ' enter ->', t2)
    // status popover: open, Escape returns focus
    await page.focus('header button[aria-label^="Data status"]')
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    const pop = await page.evaluate(() => ({ open: !!document.querySelector('.popover[data-ready=true]'), exp: document.querySelector('header button[aria-label^="Data status"]').getAttribute('aria-expanded'), desc: document.querySelector('header button[aria-label^="Data status"]').getAttribute('aria-describedby') }))
    await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    const after = await page.evaluate(() => ({ open: !!document.querySelector('.popover'), focus: document.activeElement.getAttribute('aria-label') }))
    console.log('POPOVER (status) open:', JSON.stringify(pop), ' after Esc:', JSON.stringify(after))
    // Does Tab from an open popover trigger go to the next control (popover not a trap) and does popover close when focus leaves?
    await page.focus('header button[aria-label^="Data status"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    await page.keyboard.press('Tab'); await page.waitForTimeout(300)
    const afterTab = await page.evaluate(() => ({ popoverStillOpen: !!document.querySelector('.popover'), focus: (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent).slice(0, 30) }))
    console.log('POPOVER Tab-away: ', JSON.stringify(afterTab))
    await page.keyboard.press('Escape')
    // mission tabs
    await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(1500)
    await page.focus('[role=tab][aria-selected=true]')
    const seq = []
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home']) {
      await page.keyboard.press(k); await page.waitForTimeout(150)
      seq.push(k + '->' + (await page.evaluate(() => document.activeElement.textContent + '/' + document.activeElement.getAttribute('aria-selected'))))
    }
    console.log('TABS:', seq.join('  '))
    const panels = await page.evaluate(() => [...document.querySelectorAll('[role=tabpanel]')].map((p) => `${p.id}:${getComputedStyle(p).visibility}`))
    console.log('TABPANEL visibility after Home:', panels.join(' '))
    // Term in an inactive hidden panel is not focusable
    const hiddenTermFocusable = await page.evaluate(() => [...document.querySelectorAll('[role=tabpanel][data-active=false] .term')].map((b) => { b.focus(); return document.activeElement === b }))
    console.log('Terms inside hidden tab panels focusable?', JSON.stringify(hiddenTermFocusable))
    await ctx.close()
  }

  // ---------- 4. mobile menu focus + escape
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(800)
    await page.focus('button[aria-controls=section-menu]'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    const o = await page.evaluate(() => ({ nav: !!document.getElementById('section-menu'), exp: document.querySelector('button[aria-controls=section-menu]').getAttribute('aria-expanded'), label: document.querySelector('button[aria-controls=section-menu]').getAttribute('aria-label') }))
    await page.keyboard.press('Tab'); await page.waitForTimeout(150)
    const f1 = await page.evaluate(() => document.activeElement.textContent)
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    const c = await page.evaluate(() => ({ nav: !!document.getElementById('section-menu'), focus: document.activeElement.getAttribute('aria-label') }))
    console.log('MENU open:', JSON.stringify(o), ' Tab ->', f1, ' after Esc:', JSON.stringify(c))
    await ctx.close()
  }
  await browser.close()
})()
