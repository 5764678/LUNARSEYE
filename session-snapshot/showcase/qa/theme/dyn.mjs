import { chromium, newPage, settle, scrollTo, positions, BASE, OUT, lum, ratio } from './common.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const results = {}

// in-page sampler: every frame for `ms`, record body bg, h1/callout text colour, canvas neutral stroke colour/alpha
const SAMPLER = (ms) => new Promise((resolve) => {
  const c = document.querySelector('canvas.scene-canvas'); const ctx = c.getContext('2d')
  const out = []; const t0 = performance.now()
  const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number)
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
  const w = Math.min(700, c.width), h = Math.min(500, c.height), x0 = Math.floor((c.width - w) / 2), y0 = Math.floor((c.height - h) / 2)
  const textEl = document.querySelector('.callout-title, #hero-title') // first callout title
  const tick = () => {
    const t = performance.now() - t0
    const d = ctx.getImageData(x0, y0, w, h).data
    const rs = [], as = []
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]
      if (a >= 110 && Math.abs(d[i] - d[i + 1]) < 14 && Math.abs(d[i + 1] - d[i + 2]) < 14) { rs.push(d[i]); as.push(a) }
    }
    rs.sort((p, q) => p - q); as.sort((p, q) => p - q)
    const bg = rgb(getComputedStyle(document.body).backgroundColor)
    const fg = rgb(getComputedStyle(document.documentElement).getPropertyValue('--c-fg') ? getComputedStyle(document.body).color : 'rgb(0,0,0)')
    const sr = rs.length ? rs[Math.floor(rs.length / 2)] : null, sa = as.length ? as[Math.floor(as.length / 2)] / 255 : null
    let strokeRatio = null
    if (sr !== null) { const comp = [0, 1, 2].map((k) => sa * sr + (1 - sa) * bg[k]); strokeRatio = cr(comp, bg) }
    out.push({ t: Math.round(t), bg: bg[0], text: fg[0], strokeR: sr, strokeA: sa === null ? null : +sa.toFixed(2), strokeRatio: strokeRatio && +strokeRatio.toFixed(2), textRatio: +cr(fg, bg).toFixed(2), n: rs.length })
    if (t < ms) requestAnimationFrame(tick); else resolve(out)
  }
  requestAnimationFrame(tick)
})

// T1: transition sampling, both directions, at orbit mid stage 2
for (const [from, to] of [['dark', 'light'], ['light', 'dark']]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme: from })
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const pos = await positions(page)
  await scrollTo(page, pos.s2); await settle(page, 1800)
  const before = await page.evaluate(SAMPLER, 120)
  const p = page.evaluate(SAMPLER, 900)
  await page.waitForTimeout(30)
  await page.getByRole('switch', { name: 'Light mode' }).first().click()
  const samples = await p
  await settle(page, 600)
  const after = await page.evaluate(SAMPLER, 120)
  results[`T1_${from}_to_${to}`] = { before: before.slice(-1)[0], samples, after: after.slice(-1)[0] }
  await context.close()
}

// T2: first paint without stored choice, system light
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
  const page = await context.newPage()
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const r = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, meta: document.querySelector('meta[name=theme-color]').content, ls: localStorage.getItem('orbital-theme') }))
  results.T2_system_light_no_choice = r
  await page.screenshot({ path: `${OUT}/dyn/T2-system-light.png` })
  await context.close()
}

// T3: toggle theme while canvas is inactive (bento), come back to orbit, verify canvas palette
for (const [from, to, expectR] of [['dark', 'light', 29], ['light', 'dark', 245]]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme: from })
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const pos = await positions(page)
  await scrollTo(page, pos.tele2); await settle(page, 1500)
  await page.getByRole('switch', { name: 'Light mode' }).first().click(); await settle(page, 900)
  await scrollTo(page, pos.s1); await settle(page, 1800)
  const s = (await page.evaluate(SAMPLER, 100)).slice(-1)[0]
  results[`T3_toggle_in_bento_${from}_to_${to}`] = { expectedStrokeR: expectR, got: s }
  await page.screenshot({ path: `${OUT}/dyn/T3-${from}-to-${to}-orbit.png` })
  await context.close()
}

// T4: reduced motion light + dark stills
for (const theme of ['light', 'dark']) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme, reduced: true })
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
  const pos = await positions(page)
  for (const [n, y] of [['hero', 0], ['orbit', pos.s1], ['missions', pos.missions]]) { await scrollTo(page, y); await settle(page, 1200); await page.screenshot({ path: `${OUT}/dyn/T4-reduced-${theme}-${n}.png` }) }
  await context.close()
}

// T5: bright APOD image behind translucent header
const bright = readFileSync(`${OUT}/fixtures/bright.jpg`)
for (const theme of ['dark', 'light']) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900, theme })
  await context.route('https://apod.nasa.gov/apod/image/**', (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: bright }))
  await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1800)
  const pos = await positions(page)
  await scrollTo(page, pos.tele1 + 520); await settle(page, 2200)
  await page.screenshot({ path: `${OUT}/dyn/T5-bright-apod-${theme}-header.png`, clip: { x: 0, y: 0, width: 1440, height: 140 } })
  await page.screenshot({ path: `${OUT}/dyn/T5-bright-apod-${theme}-full.png` })
  await context.close()
}
writeFileSync(`${OUT}/dyn/results.json`, JSON.stringify(results, null, 1))
// compact print
for (const k of Object.keys(results)) {
  if (k.startsWith('T1')) {
    const s = results[k].samples
    const below = s.filter((r) => r.strokeRatio !== null && r.strokeRatio < 1.5)
    const textBelow = s.filter((r) => r.textRatio < 3)
    const ms = (arr) => arr.length ? `${arr[0].t}-${arr[arr.length - 1].t}ms (${arr.length} frames)` : 'none'
    console.log(k, 'frames', s.length, '| stroke<1.5:1 window', ms(below), '| min stroke ratio', Math.min(...s.filter(r => r.strokeRatio !== null).map(r => r.strokeRatio)), '| text<3:1 window', ms(textBelow), '| min text ratio', Math.min(...s.map(r => r.textRatio)))
    console.log('   before', JSON.stringify(results[k].before), '\n   after ', JSON.stringify(results[k].after))
  } else console.log(k, JSON.stringify(results[k]))
}
await browser.close()
