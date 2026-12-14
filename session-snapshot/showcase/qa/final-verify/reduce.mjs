import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const R = {}
const canvasHash = (page) => page.evaluate(() => {
  const c = document.querySelector('canvas.scene-canvas'); if (!c) return null
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0
  return h
})
// 1. reduced from load
for (const [w, h] of [[1440, 900], [390, 844]]) {
  for (const theme of ['dark', 'light']) {
    const { page, logs, context } = await newPage(browser, { width: w, height: h, theme, reduced: true, touch: w < 500 })
    await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1800)
    const k = `reduced-${w}-${theme}`
    const info = await page.evaluate(() => ({
      sticky: !!document.querySelector('.stage-sticky'),
      cards: document.querySelectorAll('#orbit li').length,
      callouts: document.querySelectorAll('.callout').length,
      heroOpacity: getComputedStyle(document.querySelector('#mission')).opacity,
      mq: matchMedia('(prefers-reduced-motion: reduce)').matches,
      transitionDurSample: getComputedStyle(document.querySelector('.bento-card') ?? document.body).transitionDuration,
    }))
    const hA = await canvasHash(page); await sleep(page, 1200); const hB = await canvasHash(page)
    info.canvasStaticOverTime = hA === hB
    const pos = await page.evaluate(() => {
      const top = (id) => document.getElementById(id).getBoundingClientRect().top + scrollY
      return { orbit: top('orbit'), tele: top('telemetry'), miss: top('missions'), end: document.documentElement.scrollHeight }
    })
    for (const [name, y] of [['hero', 0], ['orbit', pos.orbit - 40], ['orbit2', pos.orbit + h * 0.8], ['tele', pos.tele + h * 0.9], ['miss', pos.miss + 40], ['end', pos.end]]) {
      await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
      await sleep(page, 900)
      await page.screenshot({ path: `${OUT}/shots/${k}-${name}.png` })
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await sleep(page, 400)
    if (w >= 640) {
      await page.click('header nav a[href="#orbit"]')
    } else {
      await page.click('button[aria-controls="section-menu"], header button[aria-label*="menu" i]')
      await sleep(page, 500)
      await page.click('#section-menu a[href="#orbit"]')
    }
    await sleep(page, 1500)
    info.orbitAnchorTop = await page.evaluate(() => Math.round(document.getElementById('orbit').getBoundingClientRect().top))
    await page.evaluate(() => document.getElementById('missions').scrollIntoView({ behavior: 'instant' }))
    await sleep(page, 700)
    const tabs = await page.$$('[role="tab"]')
    await tabs[1].click()
    await sleep(page, 400)
    info.tab2Selected = await page.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent)
    info.panelOps = await page.evaluate(() => [...document.querySelectorAll('.mission-panel')].map((p) => +Number(getComputedStyle(p).opacity).toFixed(2)))
    info.logs = logs.filter((l) => !/Failed to load resource/.test(l))
    R[k] = info
    console.log(k, JSON.stringify(info))
    await context.close()
  }
}
// 2. flip normal -> reduced -> normal; scrub still works and canvas animates
{
  const { page, logs, context } = await newPage(browser, { width: 1366, height: 768, theme: 'dark' })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  const geo = () => page.evaluate(() => { const t = document.getElementById('orbit'); const s = document.querySelector('.stage-sticky'); return { top0: t.getBoundingClientRect().top + scrollY, span: s ? t.offsetHeight - s.offsetHeight : null } })
  await page.emulateMedia({ reducedMotion: 'reduce' }); await sleep(page, 1200)
  R.flip = { reduceSticky: !!(await page.$('.stage-sticky')), reduceCards: await page.evaluate(() => document.querySelectorAll('#orbit li').length) }
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(page, 1500)
  const g = await geo()
  R.flip.backSticky = !!(await page.$('.stage-sticky'))
  R.flip.stages = []
  for (const p of [0.18, 0.51, 0.835]) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), g.top0 + g.span * p)
    await sleep(page, 1400)
    const a = await canvasHash(page)
    await sleep(page, 500)
    const b = await canvasHash(page)
    const ops = await page.evaluate(() => [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)))
    R.flip.stages.push({ p, ops, canvasAnimating: a !== b })
  }
  R.flip.logs = logs.filter((l) => !/Failed to load resource/.test(l))
  console.log('flip', JSON.stringify(R.flip))
  await context.close()
}
writeFileSync(`${OUT}/reduce.json`, JSON.stringify(R, null, 1))
await browser.close()
