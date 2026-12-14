import { chromium, newPage, positions, settle as sleep } from '../../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const BASE = process.env.BASE_URL
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify'
const browser = await chromium.launch()
const rows = []
const cases = [
  { name: 'apod503', scenario: 'apod503', issBlock: false },
  { name: 'issBlocked', scenario: 'ok', issBlock: true },
  { name: 'apod503+issBlocked', scenario: 'apod503', issBlock: true },
  { name: 'allDown', scenario: 'allDown', issBlock: true },
]
for (const c of cases) {
  for (const [w, h, theme] of [[1440, 900, 'dark'], [390, 844, 'light']]) {
    const { page, logs, context, counts } = await newPage(browser, { width: w, height: h, theme, scenario: c.scenario, touch: w < 500 })
    if (c.issBlock) {
      await context.route('https://api.wheretheiss.at/**', (r) => r.abort('blockedbyclient'))
      await context.route('http://api.open-notify.org/**', (r) => r.abort('blockedbyclient'))
      await context.route('https://api.open-notify.org/**', (r) => r.abort('blockedbyclient'))
    }
    const reqFails = []
    page.on('requestfailed', (rq) => reqFails.push(rq.url().slice(0, 60)))
    await page.goto(BASE, { waitUntil: 'load' })
    await sleep(page, 2500)
    const pos = await positions(page)
    for (const k of ['tele1', 'tele2', 'tele3']) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), pos[k])
      await sleep(page, 1300)
      await page.screenshot({ path: `${OUT}/shots/fail-${c.name}-${w}-${k}.png` })
    }
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), pos.tele2)
    await sleep(page, 800)
    const r = await page.evaluate(() => {
      const imgs = [...document.images]
      const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc !== '').length
      const status = document.querySelector('button[aria-label^="Data status"]')?.getAttribute('aria-label')
      const cards = [...document.querySelectorAll('article')].map((a) => ({
        id: a.id || a.getAttribute('aria-labelledby'),
        prov: (a.querySelector('.micro.inline-flex')?.textContent ?? a.querySelector('header')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70),
        h: Math.round(a.getBoundingClientRect().height),
      }))
      const txt = (id) => document.getElementById(id)?.innerText.replace(/\s+/g, ' ').slice(0, 200)
      return {
        h1: !!document.querySelector('h1'), broken, status, cards,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        issText: document.querySelector('#iss')?.innerText.replace(/\s+/g, ' ').slice(0, 260),
        apodText: document.querySelector('article[aria-labelledby="apod-title"]')?.innerText.replace(/\s+/g, ' ').slice(0, 260),
        apodImgOk: (() => { const i = document.querySelector('article[aria-labelledby="apod-title"] img'); return i ? { src: i.currentSrc.slice(0, 70), w: i.naturalWidth } : null })(),
      }
    })
    const appLogs = logs.filter((l) => !/Failed to load resource/.test(l))
    const netLogs = logs.filter((l) => /Failed to load resource/.test(l))
    const row = { case: c.name, vp: `${w}x${h}-${theme}`, appConsoleMsgs: appLogs, browserNetworkLogs: netLogs.length, netLogSample: netLogs.slice(0, 2), reqFails: reqFails.length, counts, ...r }
    rows.push(row)
    console.log(JSON.stringify(row))
    await context.close()
  }
}
writeFileSync(`${OUT}/fail.json`, JSON.stringify(rows, null, 1))
await browser.close()
