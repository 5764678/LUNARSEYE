import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const R = {}

// reload mid-track: are callouts consistent with scroll?
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  await page.evaluate(() => scrollTo({ top: 1551, behavior: 'instant' })); await sleep(page, 1200)
  await page.reload({ waitUntil: 'load' }); await sleep(page, 2500)
  R.reloadMidTrack = await page.evaluate(() => ({ y: Math.round(scrollY), ops: [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)) }))
  console.log('reloadMidTrack', JSON.stringify(R.reloadMidTrack))
  await context.close()
}

// desktop 1440x900 measures
{
  const { page, context } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 2000)
  R.desktop = await page.evaluate(() => {
    const X = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.left * 10) / 10 }
    const term = document.querySelector('.term')
    const ts = term ? getComputedStyle(term) : null
    const stage1Big = document.querySelector('.callout-big')?.textContent
    const rover = document.querySelector('article[aria-labelledby="rover-label"]')
    const terms = [...document.querySelectorAll('.term')].map((t) => t.textContent.trim())
    return {
      left: { headerLogo: X('header a'), bentoH2: X('#telemetry-title'), footerH: X('footer h2, footer h3, footer p'), calloutTitleHidden: null },
      stage1Big, terms,
      termUnderline: ts ? { color: ts.textDecorationColor, style: ts.textDecorationStyle, line: ts.textDecorationLine, thickness: ts.textDecorationThickness } : null,
      roverInstrumentLines: rover ? [...rover.querySelectorAll('li')].slice(0, 7).map((li) => li.innerText.replace(/\s+/g, ' ').slice(0, 90)) : null,
      roverTempLabel: rover ? [...rover.querySelectorAll('.micro')].map((m) => m.textContent.trim()).find((t) => /temperature/i.test(t)) : null,
      stageTitles: [...document.querySelectorAll('.callout-title')].map((t) => t.textContent),
    }
  })
  // mission copy left edge
  await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant' })); await sleep(page, 900)
  R.desktop.left.missionCopy = await page.evaluate(() => { const h = document.querySelector('#missions h3, #missions [role="tabpanel"] h2, #missions h2:not(.sr-only)'); return h ? Math.round(h.getBoundingClientRect().left * 10) / 10 : null })
  R.desktop.left.missionStat = await page.evaluate(() => { const e = document.querySelector('#missions dl, #missions dt'); return e ? Math.round(e.getBoundingClientRect().left * 10) / 10 : null })
  // NEO count alignment
  R.desktop.neoCountLeft = await page.evaluate(() => {
    const card = document.querySelector('article[aria-labelledby="neo-label"]')
    const label = card.querySelector('.micro'); const big = [...card.querySelectorAll('*')].find((e) => /^\d+$/.test(e.textContent.trim()) && e.children.length <= 1 && getComputedStyle(e).fontSize.startsWith('6'))
    return { label: Math.round(label.getBoundingClientRect().left), count: big ? Math.round(big.getBoundingClientRect().left) : null }
  })
  // mission panel ghosting: sample opacities of panels at rAF during tab switch
  await page.evaluate(() => {
    window.__g = []
    const t0 = performance.now()
    const f = () => { window.__g.push([performance.now() - t0, ...[...document.querySelectorAll('.mission-panel')].map((p) => Number(getComputedStyle(p).opacity))]); requestAnimationFrame(f) }
    requestAnimationFrame(f)
  })
  const tabs = await page.$$('[role="tab"]')
  await sleep(page, 200)
  const tStart = await page.evaluate(() => performance.now())
  await tabs[1].click()
  await sleep(page, 1200)
  const g = await page.evaluate(() => window.__g)
  const both = g.filter((r) => { const v = r.slice(1).filter((o) => o > 0.1); return v.length >= 2 })
  const maxPair = Math.max(...g.map((r) => { const s = r.slice(1).sort((a, b) => b - a); return s[1] ?? 0 }))
  const dtMs = both.length > 1 ? both.at(-1)[0] - both[0][0] : 0
  const dip = Math.min(...g.filter((r) => r[0] > 150 && r[0] < 900).map((r) => Math.max(...r.slice(1))))
  R.desktop.panelGhost = { dipMinOfMaxOpacity: +dip.toFixed(2), framesWithTwoPanelsAbove0_1: both.length, durationMs: Math.round(dtMs), maxSecondPanelOpacity: +maxPair.toFixed(2) }
  console.log('desktop', JSON.stringify(R.desktop))
  await context.close()
}

// ISS digits motion and status dot first paint
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.addInitScript(() => {
    window.__st = []
    const t0 = performance.now()
    const tick = () => {
      const b = document.querySelector('button[aria-label^="Data status"]')
      const lbl = b ? b.getAttribute('aria-label') : null
      const last = window.__st.at(-1)
      if (lbl && (!last || last[1] !== lbl)) window.__st.push([Math.round(performance.now() - t0), lbl])
    }
    setInterval(tick, 15)
  })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 2500)
  R.statusTimeline = await page.evaluate(() => window.__st)
  console.log('statusTimeline', JSON.stringify(R.statusTimeline))
  // ISS digit mutation bursts over 20 s
  await page.evaluate(() => document.querySelector('article[aria-labelledby="iss-label"]').scrollIntoView({ behavior: 'instant', block: 'center' }))
  await sleep(page, 1500)
  await page.evaluate(() => {
    window.__mut = []
    const t0 = performance.now()
    new MutationObserver((l) => window.__mut.push([Math.round(performance.now() - t0), l.length])).observe(document.querySelector('article[aria-labelledby="iss-label"]'), { subtree: true, childList: true, characterData: true })
  })
  await sleep(page, 20000)
  const mut = await page.evaluate(() => window.__mut)
  const bursts = []
  for (const [t] of mut) { if (!bursts.length || t - bursts.at(-1).end > 400) bursts.push({ start: t, end: t }); else bursts.at(-1).end = t }
  R.issDigits = { bursts: bursts.length, totalMs: bursts.reduce((a, b) => a + (b.end - b.start), 0), windowMs: 20000, mutations: mut.reduce((a, b) => a + b[1], 0) }
  console.log('issDigits', JSON.stringify(R.issDigits))
  await context.close()
}

// mobile 390x844
{
  const { page, context } = await newPage(browser, { width: 390, height: 844, touch: true })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 2000)
  await page.evaluate(() => document.getElementById('telemetry').scrollIntoView({ behavior: 'instant' })); await sleep(page, 900)
  R.mobile = await page.evaluate(() => {
    const lines = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size }
    const hdr = (id) => { const a = document.querySelector(`article[aria-labelledby="${id}-label"]`); const h = a?.querySelector('header'); return h ? { height: Math.round(h.getBoundingClientRect().height), labelLines: lines(h.querySelector('.micro, h3, h4') ?? h) } : null }
    const cap = document.querySelector('article[aria-labelledby="iss-label"] p')
    // hover rules
    let uncond = 0, cond = 0
    for (const ss of document.styleSheets) {
      let rules; try { rules = ss.cssRules } catch { continue }
      const walk = (rs, inHover) => { for (const r of rs) { if (r.cssRules) walk(r.cssRules, inHover || (r.conditionText ?? r.media?.mediaText ?? '').includes('hover')); else if (r.selectorText && r.selectorText.includes(':hover')) { inHover ? cond++ : uncond++ } } }
      walk(rules, false)
    }
    return {
      issHeader: hdr('iss'), roverHeader: hdr('rover'), neoHeader: hdr('neo'),
      captionPx: cap ? getComputedStyle(cap).fontSize : null,
      microPx: getComputedStyle(document.querySelector('.micro')).fontSize,
      hoverRules: { unconditioned: uncond, insideHoverMedia: cond },
    }
  })
  // menu clock
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(page, 500)
  await page.click('button[aria-controls="section-menu"], header button[aria-label*="menu" i]')
  await sleep(page, 700)
  R.mobile.menuText = await page.evaluate(() => document.getElementById('section-menu')?.innerText.replace(/\s+/g, ' '))
  R.mobile.menuItemSizes = await page.evaluate(() => [...document.querySelectorAll('#section-menu a')].map((a) => { const r = a.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }))
  await page.screenshot({ path: `${OUT}/shots/mobile-menu.png` })
  // tap targets overall
  await page.keyboard.press('Escape'); await sleep(page, 400)
  R.mobile.smallTargets = await page.evaluate(() => {
    const out = []
    for (const e of document.querySelectorAll('a[href], button, [role="tab"]')) {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
      if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden') continue
      if (e.closest('.sr-only') || cs.position === 'absolute' && r.width < 2) continue
      if (r.height < 44 || r.width < 44) out.push(`${e.tagName.toLowerCase()}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}] ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    return out.slice(0, 15)
  })
  console.log('mobile', JSON.stringify(R.mobile))
  // mission copy over globe on phone: compare title box vs the canvas globe center
  await context.close()
}
writeFileSync(`${OUT}/friction-data.json`, JSON.stringify(R, null, 1))
await browser.close()
