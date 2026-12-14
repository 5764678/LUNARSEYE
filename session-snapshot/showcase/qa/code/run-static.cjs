// Static a11y/structure checks: console cleanliness over a full scroll, axe-core, ids, landmarks, headings, target sizes.
const { chromium } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const URL = 'http://127.0.0.1:4417/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/'

async function scrollAll(page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  const vh = await page.evaluate(() => window.innerHeight)
  for (let y = 0; y < h; y += Math.round(vh * 0.6)) {
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y)
    await page.waitForTimeout(120)
  }
}

async function runCase(browser, name, ctxOpts, theme) {
  const ctx = await browser.newContext({ deviceScaleFactor: 1, ...ctxOpts })
  const page = await ctx.newPage()
  const logs = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message))
  page.on('requestfailed', (r) => logs.push('requestfailed: ' + r.url() + ' ' + (r.failure() || {}).errorText))
  // mock all network so there are zero live calls and no external failures
  await page.route(/api\.nasa\.gov|wheretheiss|open-notify/, (r) => r.abort())
  await page.addInitScript((t) => { try { localStorage.setItem('orbital-theme', t) } catch {} }, theme)
  await page.goto(URL, { waitUntil: 'load' })
  await page.waitForTimeout(800)
  await scrollAll(page)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(3500)
  const res = { name, theme, logs }

  // axe
  await page.evaluate(axeSrc)
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ['violations', 'incomplete'] })
    return {
      violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => ({ t: n.target.join(' '), s: (n.failureSummary || '').split('\n').slice(0, 3).join(' | ') })) })),
      incomplete: r.incomplete.map((v) => ({ id: v.id, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })),
    }
  })
  res.axe = axe

  // structure
  res.structure = await page.evaluate(() => {
    const out = {}
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
    out.dupIds = ids.filter((id, i) => ids.indexOf(id) !== i)
    out.badLabelledby = []
    for (const e of document.querySelectorAll('[aria-labelledby],[aria-controls],[aria-describedby]')) {
      for (const attr of ['aria-labelledby', 'aria-controls', 'aria-describedby']) {
        const v = e.getAttribute(attr)
        if (!v) continue
        for (const id of v.split(/\s+/)) if (!document.getElementById(id)) out.badLabelledby.push(`${e.tagName.toLowerCase()}[${attr}=${id}] ${e.className && String(e.className).slice(0, 40)}`)
      }
    }
    out.headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => `${h.tagName.toLowerCase()}: ${h.textContent.trim().slice(0, 50)}${h.closest('[aria-hidden=true]') ? ' [aria-hidden]' : ''}`)
    out.landmarks = [...document.querySelectorAll('header,main,nav,footer,aside,section[aria-labelledby],section[aria-label],[role=region],article')].map((e) => `${e.tagName.toLowerCase()}${e.getAttribute('aria-label') ? ' "' + e.getAttribute('aria-label') + '"' : ''}${e.getAttribute('aria-labelledby') ? ' lb=' + e.getAttribute('aria-labelledby') : ''}`)
    out.ariaHiddenFocusable = [...document.querySelectorAll('[aria-hidden=true] a[href],[aria-hidden=true] button,[aria-hidden=true] [tabindex]:not([tabindex="-1"])')].map((e) => e.outerHTML.slice(0, 80))
    out.imgs = [...document.images].map((i) => ({ src: i.src.split('/').slice(-2).join('/'), alt: i.getAttribute('alt'), w: i.naturalWidth }))
    out.buttonsNoName = [...document.querySelectorAll('button,a[href]')].filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('aria-labelledby'))).map((e) => e.outerHTML.slice(0, 80))
    out.labelInName = [...document.querySelectorAll('button,a[href],[role=switch],[role=tab]')].map((e) => {
      const aria = (e.getAttribute('aria-label') || '').trim().toLowerCase()
      const vis = [...e.childNodes].map(function walk(n) { return n.nodeType === 3 ? n.textContent : n.nodeType === 1 && n.getAttribute('aria-hidden') !== 'true' && !n.classList.contains('sr-only') ? [...n.childNodes].map(walk).join('') : '' }).join('').replace(/\s+/g, ' ').trim().toLowerCase()
      return aria && vis && !aria.includes(vis) ? `aria-label="${aria}" visible="${vis}"` : null
    }).filter(Boolean)
    out.tabindexPositive = [...document.querySelectorAll('[tabindex]')].filter((e) => Number(e.getAttribute('tabindex')) > 0).length
    out.lang = document.documentElement.lang
    return out
  })

  // interactive element sizes (visible, in-flow)
  res.targets = await page.evaluate(() => {
    const sel = 'a[href],button,[role=tab],[role=switch],summary,input,select,textarea'
    const out = []
    for (const e of document.querySelectorAll(sel)) {
      const r = e.getBoundingClientRect()
      const cs = getComputedStyle(e)
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue
      if (e.closest('.sr-only') || e.classList.contains('skip-link')) continue
      const small = r.width < 43.5 || r.height < 43.5
      if (small) out.push({ el: `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)} "${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 28)}"`, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, inline: cs.display.startsWith('inline') && !!e.closest('p,dt,span,li') })
    }
    return out
  })
  fs.writeFileSync(OUT + `static-${name}-${theme}.json`, JSON.stringify(res, null, 1))
  await ctx.close()
  return res
}

;(async () => {
  const browser = await chromium.launch()
  const cases = [
    ['desktop1366', { viewport: { width: 1366, height: 768 } }],
    ['mobile390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ]
  for (const [name, o] of cases) for (const theme of ['dark', 'light']) {
    const r = await runCase(browser, name, o, theme)
    console.log(`== ${name} ${theme}: console/page issues=${r.logs.length}; axe violations=${r.axe.violations.length}; incomplete=${r.axe.incomplete.length}; dupIds=${r.structure.dupIds.length}; danglingRefs=${r.structure.badLabelledby.length}; small targets=${r.targets.length}`)
    for (const l of r.logs.slice(0, 8)) console.log('   LOG', l.slice(0, 220))
    for (const v of r.axe.violations) console.log('   AXE', v.id, v.impact, v.nodes.length, JSON.stringify(v.nodes.slice(0, 2)).slice(0, 300))
  }
  await browser.close()
})()
