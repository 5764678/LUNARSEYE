import { chromium, newPage, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const R = {}
const ops = (page) => page.evaluate(() => [...document.querySelectorAll('.callout')].map((c) => +Number(getComputedStyle(c).opacity).toFixed(2)))
const info = (page) => page.evaluate(() => {
  const t = document.getElementById('orbit'); const s = document.querySelector('.stage-sticky')
  const span = t.offsetHeight - (s?.offsetHeight ?? innerHeight)
  return { y: Math.round(scrollY), progress: +((-t.getBoundingClientRect().top) / span).toFixed(3) }
})

// ---- A. Space / PageDown stepping at 1366x768
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  await page.mouse.move(600, 400)
  const rows = []
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press('Space')
    await sleep(page, 1500)
    rows.push({ press: i, ...(await info(page)), ops: await ops(page) })
  }
  R.spaceStepping = rows
  const seen = new Set(); rows.forEach((r) => r.ops.forEach((o, i) => { if (o >= 0.9) seen.add(i + 1) }))
  R.spaceStagesSeenAtFullOpacity = [...seen]
  console.log('space', JSON.stringify(R.spaceStepping.map((r) => [r.press, r.y, r.ops.join('/')])), 'seen', [...seen])
  await context.close()
}

// ---- B. wheel pacing: time each stage spends at opacity >= 0.9
for (const [label, dy, gap] of [['steady wheel 100px/180ms', 100, 180], ['fast wheel 100px/60ms', 100, 60]]) {
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  await page.mouse.move(600, 400)
  await page.evaluate(() => {
    window.__s = []
    const t0 = performance.now()
    const f = () => { window.__s.push([performance.now() - t0, ...[...document.querySelectorAll('.callout')].map((c) => Number(getComputedStyle(c).opacity))]); requestAnimationFrame(f) }
    requestAnimationFrame(f)
  })
  const total = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
  const steps = Math.ceil(total / dy)
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy); await sleep(page, gap) }
  await sleep(page, 400)
  const s = await page.evaluate(() => window.__s)
  const secs = [0, 1, 2].map((k) => {
    let tot = 0
    for (let i = 1; i < s.length; i++) if (s[i][k + 1] >= 0.9) tot += (s[i][0] - s[i - 1][0])
    return +(tot / 1000).toFixed(2)
  })
  R[label] = { secondsAtOpacityGE0_9: secs, maxOpacity: [0, 1, 2].map((k) => +Math.max(...s.map((r) => r[k + 1])).toFixed(2)) }
  console.log(label, JSON.stringify(R[label]))
  await context.close()
}

// ---- C. ticks, anchors, deep links, aria-current, active nav
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  R.ticks = []
  for (const i of [3, 1, 2]) {
    await page.click(`button[aria-label="Go to stage 0${i} of 03"]`)
    await sleep(page, 2600)
    R.ticks.push({ tick: i, ...(await info(page)), ops: await ops(page) })
  }
  console.log('ticks', JSON.stringify(R.ticks))
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(page, 900)
  await page.click('header nav a[href="#orbit"]'); await sleep(page, 2600)
  R.orbitAnchor = { ...(await info(page)), ops: await ops(page) }
  // hero cue
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(page, 900)
  const cue = await page.$('#mission a[href="#orbit"]')
  if (cue) { await cue.click(); await sleep(page, 2600); R.heroCueLanding = { ...(await info(page)), ops: await ops(page) } }
  console.log('orbitAnchor', JSON.stringify(R.orbitAnchor), 'heroCue', JSON.stringify(R.heroCueLanding))
  // aria-current as we visit sections
  const cur = async () => page.evaluate(() => [...document.querySelectorAll('header nav a')].map((a) => `${a.textContent.trim()}:${a.getAttribute('aria-current') ?? '-'}`).join(' '))
  R.ariaCurrent = {}
  for (const [name, id] of [['overview', 'mission'], ['orbit', 'orbit'], ['telemetry', 'telemetry'], ['missions', 'missions']]) {
    await page.evaluate((i) => { const e = document.getElementById(i); const y = e.getBoundingClientRect().top + scrollY + (i === 'orbit' ? 600 : 100); scrollTo({ top: y, behavior: 'instant' }) }, id)
    await sleep(page, 900)
    R.ariaCurrent[name] = await cur()
  }
  console.log('ariaCurrent', JSON.stringify(R.ariaCurrent))
  await context.close()
  // deep links
  R.deepLinks = {}
  for (const h of ['#telemetry', '#orbit', '#missions']) {
    const c = await newPage(browser, { width: 1366, height: 768 })
    await c.page.goto(BASE + h, { waitUntil: 'load' }); await sleep(c.page, 2800)
    R.deepLinks[h] = await c.page.evaluate((hh) => ({ y: Math.round(scrollY), targetTop: Math.round(document.querySelector(hh).getBoundingClientRect().top), callouts: [...document.querySelectorAll('.callout')].map((x) => +Number(getComputedStyle(x).opacity).toFixed(2)) }), h)
    await c.context.close()
  }
  console.log('deep', JSON.stringify(R.deepLinks))
  // reload mid-page
  const c = await newPage(browser, { width: 1366, height: 768 })
  await c.page.goto(BASE, { waitUntil: 'load' }); await sleep(c.page, 1500)
  await c.page.evaluate(() => scrollTo({ top: 1700, behavior: 'instant' })); await sleep(c.page, 1000)
  await c.page.reload({ waitUntil: 'load' }); await sleep(c.page, 2500)
  R.reloadAt1700 = await c.page.evaluate(() => ({ y: Math.round(scrollY), restoration: history.scrollRestoration }))
  console.log('reload', JSON.stringify(R.reloadAt1700))
  await c.context.close()
}

// ---- D. blank beat between hero headline and stage 1
{
  const { page, context } = await newPage(browser, { width: 1366, height: 768 })
  await page.goto(BASE, { waitUntil: 'load' }); await sleep(page, 1500)
  const rows = []
  for (let y = 0; y <= 1500; y += 30) {
    await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y)
    await sleep(page, 260)
    rows.push(await page.evaluate(() => {
      const h1 = document.querySelector('h1')
      let el = h1, op = 1
      while (el && el !== document.body) { op *= Number(getComputedStyle(el).opacity); el = el.parentElement }
      const c = Number(getComputedStyle(document.querySelector('.callout')).opacity)
      return { y: Math.round(scrollY), hero: +op.toFixed(2), c1: +c.toFixed(2) }
    }))
  }
  const blank = rows.filter((r) => r.hero < 0.05 && r.c1 < 0.05)
  R.blankBeat = { px: blank.length ? blank.at(-1).y - blank[0].y + 30 : 0, from: blank[0]?.y, to: blank.at(-1)?.y, vh: 768, heroFadeEndY: rows.find((r) => r.hero < 0.05)?.y, stage1StartY: rows.find((r) => r.c1 >= 0.05)?.y }
  console.log('blank', JSON.stringify(R.blankBeat))
  await context.close()
}
writeFileSync(`${OUT}/friction-nav.json`, JSON.stringify(R, null, 1))
await browser.close()
