// Verification of the fixer's changes. Run: node v1.mjs  (preview on 4961)
import { chromium, newPage, positions, settle } from '../../tests/harness.mjs'


const BASE = 'http://127.0.0.1:4961/'
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/fix-verify'
const browser = await chromium.launch()
const res = {}
const note = (k, v) => { res[k] = v; console.log(k, JSON.stringify(v)) }

async function trackInfo(page) {
  return page.evaluate(() => {
    const t = document.getElementById('orbit')
    const vh = window.innerHeight
    const r = t.getBoundingClientRect()
    const span = r.height - vh
    const callouts = [...document.querySelectorAll('.callout')].map((c) => +getComputedStyle(c).opacity)
    return { y: Math.round(scrollY), progress: +((-r.top) / span).toFixed(3), callouts: callouts.map((v) => +v.toFixed(2)) }
  })
}

// ---- 1. basic load, console clean, both themes + sizes
for (const [w, h, theme] of [[1366, 768, 'dark'], [1366, 768, 'light'], [390, 844, 'dark'], [390, 844, 'light']]) {
  const { page, logs, context } = await newPage(browser, { width: w, height: h, theme, touch: w < 500 })
  await page.goto(BASE)
  await settle(page, 1800)
  const pos = await positions(page)
  note(`load-${w}-${theme}`, { logs, overflowX: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) })
  for (const k of ['hero0', 's1', 's2', 's3', 'tele2', 'missions', 'end']) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), pos[k])
    await settle(page, 1300)
    await page.screenshot({ path: `${OUT}/shots/${w}-${theme}-${k}.png` })
  }
  note(`logs-after-scroll-${w}-${theme}`, logs)
  await context.close()
}

// ---- 2. orbit anchor, tick buttons, aria-current
{
  const { page, logs, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE)
  await settle(page, 1500)
  await page.click('header nav a[href="#orbit"]')
  await settle(page, 2500)
  note('orbit-anchor', await trackInfo(page))
  const ticks = await page.$$('button[aria-label^="Go to stage"]')
  note('tick-count', ticks.length)
  for (const i of [2, 1, 0]) {
    await page.click(`button[aria-label="Go to stage 0${i + 1} of 03"]`)
    await settle(page, 2500)
    note(`tick-${i + 1}`, await trackInfo(page))
  }
  note('aria-current', await page.evaluate(() => [...document.querySelectorAll('header nav a')].map((a) => `${a.textContent}:${a.getAttribute('aria-current')}`)))
  await page.evaluate(() => document.getElementById('telemetry').scrollIntoView({ behavior: 'instant' }))
  await settle(page, 800)
  note('aria-current-tele', await page.evaluate(() => [...document.querySelectorAll('header nav a')].map((a) => `${a.textContent}:${a.getAttribute('aria-current')}`)))
  note('logs-anchor', logs)
  await context.close()
}

// ---- 3. reduced-motion flip both directions: callouts + canvas animating
{
  const { page, logs, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE)
  await settle(page, 1500)
  const canvasHash = () => page.evaluate(() => {
    const c = document.querySelector('canvas.scene-canvas')
    const g = c.getContext('2d')
    const d = g.getImageData(0, 0, c.width, c.height).data
    let h = 0
    for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0
    return h
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await settle(page, 1200)
  note('rm-reduce-static-orbit', await page.evaluate(() => ({ sticky: !!document.querySelector('.stage-sticky'), cards: document.querySelectorAll('#orbit li').length })))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await settle(page, 1200)
  const pos = await positions(page)
  for (const [k, y] of [['s1', pos.s1], ['s2', pos.s2], ['s3', pos.s3]]) {
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y)
    await settle(page, 1500)
    const a = await canvasHash()
    await page.waitForTimeout(250)
    const b = await canvasHash()
    note(`rm-flip-back-${k}`, { ...(await trackInfo(page)), canvasAnimating: a !== b })
  }
  // normal -> reduce with hero scrolled: hero should be full opacity
  await page.evaluate(() => window.scrollTo({ top: 380, behavior: 'instant' }))
  await settle(page, 900)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await settle(page, 900)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await settle(page, 600)
  note('rm-hero-opacity-after-reduce', await page.evaluate(() => {
    const h = document.querySelector('#hero-title').parentElement
    return { opacity: getComputedStyle(h).opacity, style: h.getAttribute('style') }
  }))
  note('logs-rm', logs)
  await context.close()
}

// ---- 4. deep link
{
  const { page, logs, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE + '#missions')
  await settle(page, 2000)
  note('deep-missions', await page.evaluate(() => ({ y: Math.round(scrollY), top: Math.round(document.getElementById('missions').getBoundingClientRect().top) })))
  await page.goto(BASE + '#orbit')
  await page.reload()
  await settle(page, 2000)
  note('deep-orbit', await trackInfo(page))
  note('logs-deep', logs)
  await context.close()
}

// ---- 5. focus visible on invisible links
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE)
  await settle(page, 1500)
  const seen = []
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(150)
    seen.push(await page.evaluate(() => {
      const a = document.activeElement
      if (!a) return null
      let o = 1
      for (let e = a; e && e !== document.body; e = e.parentElement) o *= +getComputedStyle(e).opacity
      return `${(a.getAttribute('aria-label') || a.textContent || a.tagName).trim().slice(0, 28)} | op ${o.toFixed(2)}`
    }))
  }
  note('tab-walk', seen)
  await context.close()
}

await browser.close()
