// Static + behavioural sticky checks: ancestor walk, pin sampling, header clearance, anchors, resize, wheel.
// usage: node static.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')

const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/scroll'
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4391/'
const VPS = [[1366, 768], [1440, 900], [1920, 1080], [768, 1024], [390, 844], [360, 640], [844, 390], [320, 568]]
const browser = await chromium.launch()
const all = {}

async function open(w, h, extra = {}) {
  const phone = w < 500 || h < 500
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone || w < 800, isMobile: phone, colorScheme: 'dark', ...extra })
  await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort())
  const page = await context.newPage()
  await page.goto(BASE, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1000)
  return { context, page }
}

for (const [w, h] of VPS) {
  const key = `${w}x${h}`
  const { context, page } = await open(w, h)
  const res = {}

  // 1. ancestor walk: every property that can break position: sticky
  res.walk = await page.evaluate(() => {
    const sticky = document.querySelector('.stage-sticky')
    const chain = []
    for (let el = sticky; el; el = el.parentElement) {
      const cs = getComputedStyle(el)
      const flags = []
      if (el !== sticky) {
        if (!['visible', 'clip'].includes(cs.overflowX)) flags.push('overflow-x:' + cs.overflowX)
        if (!['visible', 'clip'].includes(cs.overflowY)) flags.push('overflow-y:' + cs.overflowY)
        if (cs.contain !== 'none' && /paint|layout|strict|content/.test(cs.contain)) flags.push('contain:' + cs.contain)
      }
      if (cs.transform !== 'none' && el !== sticky) flags.push('transform')
      if (cs.filter !== 'none') flags.push('filter')
      if (cs.perspective !== 'none') flags.push('perspective')
      if (cs.willChange !== 'auto') flags.push('will-change:' + cs.willChange)
      if (cs.display === 'flex' || cs.display === 'inline-flex' || cs.display === 'grid') flags.push('display:' + cs.display + '(align-items:' + cs.alignItems + ')')
      chain.push({
        el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 3).join('.') : ''),
        position: cs.position, overflowX: cs.overflowX, overflowY: cs.overflowY, height: cs.height, flags,
      })
    }
    const track = document.getElementById('orbit')
    const csS = getComputedStyle(sticky), csT = getComputedStyle(track)
    return {
      chain,
      stickyPosition: csS.position, stickyTop: csS.top, stickyHeightCss: csS.height, trackHeightCss: csT.height,
      scrollingElement: document.scrollingElement.tagName, bodyOverflow: getComputedStyle(document.body).overflowX + '/' + getComputedStyle(document.body).overflowY,
      htmlOverflow: getComputedStyle(document.documentElement).overflowX + '/' + getComputedStyle(document.documentElement).overflowY,
      innerH: innerHeight, svh: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:100svh;width:1px;top:0'; document.body.appendChild(d); const v = d.getBoundingClientRect().height; d.remove(); return v })(),
      dvh: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:100dvh;width:1px;top:0'; document.body.appendChild(d); const v = d.getBoundingClientRect().height; d.remove(); return v })(),
      lvh: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:100lvh;width:1px;top:0'; document.body.appendChild(d); const v = d.getBoundingClientRect().height; d.remove(); return v })(),
    }
  })

  // 2. pin sampling: dense instant scroll through [-20vh, track end + 20vh]
  res.pin = await page.evaluate(async () => {
    const track = document.getElementById('orbit'), sticky = document.querySelector('.stage-sticky')
    const top0 = track.getBoundingClientRect().top + scrollY
    const span = track.offsetHeight - sticky.offsetHeight
    const vh = innerHeight
    const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const inside = [], before = [], after = []
    for (let i = 0; i <= 100; i++) {
      scrollTo({ top: top0 + (span * i) / 100, behavior: 'instant' }); await raf()
      inside.push(sticky.getBoundingClientRect().top)
    }
    for (const dv of [-0.5, -0.25, -0.1, -0.01]) {
      scrollTo({ top: Math.max(0, top0 + dv * vh), behavior: 'instant' }); await raf()
      before.push(+sticky.getBoundingClientRect().top.toFixed(2))
    }
    for (const dv of [0.01, 0.1, 0.25, 0.5, 1]) {
      scrollTo({ top: top0 + span + dv * vh, behavior: 'instant' }); await raf()
      after.push(+sticky.getBoundingClientRect().top.toFixed(2))
    }
    const bento = document.getElementById('telemetry')
    scrollTo({ top: 0, behavior: 'instant' }); await raf()
    return {
      minTop: Math.min(...inside), maxTop: Math.max(...inside), before, after, span, trackH: track.offsetHeight, stageH: sticky.offsetHeight,
      trackBottomEqualsBentoTop: Math.abs(track.getBoundingClientRect().bottom - bento.getBoundingClientRect().top),
      heroBottomEqualsTrackTop: Math.abs(document.getElementById('mission').getBoundingClientRect().bottom - track.getBoundingClientRect().top),
    }
  })

  // 3. static geometry at a hold position of stage 2: header clearance for chrome
  res.chrome = await page.evaluate(async () => {
    const track = document.getElementById('orbit'), sticky = document.querySelector('.stage-sticky')
    const top0 = track.getBoundingClientRect().top + scrollY, span = track.offsetHeight - sticky.offsetHeight
    scrollTo({ top: top0 + span * 0.53, behavior: 'instant' })
    await new Promise((r) => setTimeout(r, 1500))
    const hb = document.querySelector('.site-header').getBoundingClientRect().bottom
    const ticks = [...sticky.querySelectorAll('.w-12')].map((e) => e.getBoundingClientRect())
    const skip = sticky.querySelector('a[href="#telemetry"]').getBoundingClientRect()
    const calls = [...sticky.querySelectorAll('.callout')].map((c) => c.getBoundingClientRect())
    const tallest = calls.reduce((a, b) => (b.height > a.height ? b : a))
    return {
      headerBottom: hb, tickTop: Math.min(...ticks.map((t) => t.top)), tickBottom: Math.max(...ticks.map((t) => t.bottom)), tickRight: Math.max(...ticks.map((t) => t.right)),
      skip: { l: skip.left, t: skip.top, r: skip.right, b: skip.bottom, h: skip.height },
      calloutBlock: { top: tallest.top, bottom: tallest.bottom, left: tallest.left, right: tallest.right, h: tallest.height },
      gapChromeToCallout: tallest.top - Math.max(Math.max(...ticks.map((t) => t.bottom)), skip.bottom),
      gapChromeToCalloutTicksOnly: tallest.top - Math.max(...ticks.map((t) => t.bottom)),
    }
  })
  all[key] = res
  await context.close()
}

// 4. anchors: click the real nav links and measure where the section lands
for (const [w, h] of [[1366, 768], [1920, 1080], [768, 1024], [390, 844], [360, 640], [844, 390]]) {
  const key = `${w}x${h}`
  const { context, page } = await open(w, h)
  const out = []
  for (const id of ['orbit', 'telemetry', 'missions', 'mission']) {
    // start from the other end so the jump is real
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(300)
    const desk = page.locator(`nav[aria-label="Primary"] a[href="#${id}"]`)
    if (await desk.isVisible().catch(() => false)) await desk.click()
    else {
      await page.locator('button[aria-controls="section-menu"]').click()
      await page.locator(`#section-menu a[href="#${id}"]`).click()
    }
    // smooth scroll: wait until scrollY is stable
    let last = -1, same = 0
    for (let i = 0; i < 80 && same < 4; i++) { await page.waitForTimeout(100); const y = await page.evaluate(() => scrollY); same = y === last ? same + 1 : 0; last = y }
    await page.waitForTimeout(1500) // spring settle
    const m = await page.evaluate((id) => {
      const el = document.getElementById(id), hb = document.querySelector('.site-header').getBoundingClientRect().bottom
      const heading = el.querySelector('h1,h2,h3')
      const visHeading = [...el.querySelectorAll('h1,h2,h3')].find((x) => !x.classList.contains('sr-only') && getComputedStyle(x).display !== 'none')
      const first = el.querySelector('.micro')
      const callouts = [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2))
      const maxY = document.documentElement.scrollHeight - innerHeight
      return {
        id, sectionTop: +el.getBoundingClientRect().top.toFixed(1), headerBottom: hb, scrollY: Math.round(scrollY), maxScrollY: maxY,
        headingTop: visHeading ? +visHeading.getBoundingClientRect().top.toFixed(1) : null,
        headingH: visHeading ? +visHeading.getBoundingClientRect().height.toFixed(1) : null,
        microTop: first ? +first.getBoundingClientRect().top.toFixed(1) : null,
        calloutOpacities: id === 'orbit' ? callouts : undefined,
        hash: location.hash,
      }
    }, id)
    out.push(m)
  }
  all[key] = { ...(all[key] ?? {}), anchors: out }
  await context.close()
}

// 5. resize mid-scroll (mobile toolbar collapse / device rotation): sticky must stay pinned
for (const [w, h, h2] of [[390, 844, 760], [360, 640, 560], [1366, 768, 640]]) {
  const key = `${w}x${h}`
  const { context, page } = await open(w, h)
  const r = []
  await page.evaluate(() => { const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky'); scrollTo({ top: t.getBoundingClientRect().top + scrollY + (t.offsetHeight - s.offsetHeight) * 0.5, behavior: 'instant' }) })
  await page.waitForTimeout(1200)
  for (const hh of [h2, h, h2 - 80, h]) {
    await page.setViewportSize({ width: w, height: hh })
    await page.waitForTimeout(900)
    r.push(await page.evaluate(() => {
      const t = document.getElementById('orbit'), s = document.querySelector('.stage-sticky')
      const top0 = t.getBoundingClientRect().top + scrollY, span = t.offsetHeight - s.offsetHeight
      return { vh: innerHeight, stageTop: +s.getBoundingClientRect().top.toFixed(2), stageH: s.offsetHeight, trackH: t.offsetHeight, progress: +((scrollY - top0) / span).toFixed(3), callouts: [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)) }
    }))
  }
  all[key] = { ...(all[key] ?? {}), resize: r }
  await context.close()
}

// 6. real wheel input at 1366x768: stage top sampled every frame while wheeling through the track
{
  const { context, page } = await open(1366, 768)
  await page.evaluate(() => {
    window.__tops = []; const s = document.querySelector('.stage-sticky'); const t = document.getElementById('orbit')
    const loop = () => { const r = t.getBoundingClientRect(); if (r.top <= 0 && r.bottom >= innerHeight) window.__tops.push(+s.getBoundingClientRect().top.toFixed(2)); window.__raf = requestAnimationFrame(loop) }
    loop()
  })
  await page.mouse.move(683, 400)
  for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 90); await page.waitForTimeout(40) }
  await page.waitForTimeout(800)
  const tops = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__tops })
  all['wheel-1366x768'] = { frames: tops.length, min: Math.min(...tops), max: Math.max(...tops), nonZero: tops.filter((v) => v !== 0).length }
  await context.close()
}

writeFileSync(`${OUT}/data/static.json`, JSON.stringify(all, null, 1))
console.log('done')
await browser.close()
