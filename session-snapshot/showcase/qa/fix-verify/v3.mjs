// Retry / refresh behaviour of the data hook, using a fake clock. Run: node v3.mjs  (preview on 4961)
import { chromium, newPage } from '../../tests/harness.mjs'

const BASE = 'http://127.0.0.1:4961/'
const browser = await chromium.launch()
const note = (k, v) => console.log(k, JSON.stringify(v))

const chips = (page) =>
  page.evaluate(() => ({
    apod: document.querySelector('article[aria-labelledby="apod-title"] .micro.rounded-full:last-of-type')?.textContent ?? null,
    all: [...document.querySelectorAll('article h3 + span, article h3 ~ div span.micro')].map((e) => e.textContent),
    status: document.querySelector('[role=status]')?.textContent,
    neo: document.querySelector('article[aria-labelledby="neo-label"] h3')?.nextElementSibling?.textContent,
  }))

// 1. first APOD 503 + NEO 429, healthy afterwards; hide/show + online after the marker expires
{
  const { page, context, counts } = await newPage(browser, { width: 1366, height: 768 })
  await page.clock.install({ time: new Date('2026-12-14T10:00:00Z') })
  let healthy = false
  const apodRoute = (await import('node:fs')).readFileSync
  void apodRoute
  await context.route('https://api.nasa.gov/**', async (route) => {
    if (!healthy) {
      const isApod = route.request().url().includes('/apod')
      return route.fulfill({ status: isApod ? 503 : 429, contentType: isApod ? 'text/plain' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body: isApod ? 'upstream connect error' : '{"error":{"code":"OVER_RATE_LIMIT"}}' })
    }
    return route.fallback()
  })
  await page.goto(BASE)
  await page.clock.runFor(2500)
  note('t0 (unhealthy)', { ...(await chips(page)), apodReq: counts.apod, neoReq: counts.neo })
  healthy = true
  // visibility nudge inside the 2 minute marker window: no request
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.clock.runFor(1500)
  note('t0+nudge-within-marker', { apodReq: counts.apod, neoReq: counts.neo })
  await page.clock.fastForward(3 * 60 * 1000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.clock.runFor(3000)
  note('t0+3min nudge', { ...(await chips(page)), apodReq: counts.apod, neoReq: counts.neo })
  await context.close()
}

// 2. a healthy tab left open 7 hours: refetches (APOD date-scoped key rolls, NEO TTL), labels stay honest
{
  const { page, context, counts } = await newPage(browser, { width: 1366, height: 768 })
  await page.clock.install({ time: new Date('2026-12-14T10:00:00Z') })
  await page.goto(BASE)
  await page.clock.runFor(3000)
  note('open-0h', { ...(await chips(page)), apodReq: counts.apod, neoReq: counts.neo })
  await page.clock.fastForward(20 * 60 * 1000) // 20 min later: no refetch yet, label ages
  await page.clock.runFor(1000)
  note('open-20min', { ...(await chips(page)), apodReq: counts.apod, neoReq: counts.neo })
  await page.clock.fastForward(7 * 3600 * 1000)
  await page.clock.runFor(2000)
  await page.clock.fastForward(11 * 60 * 1000) // the 10 min check fires
  await page.clock.runFor(3000)
  note('open-7h', { ...(await chips(page)), apodReq: counts.apod, neoReq: counts.neo, neoDate: await page.evaluate(() => document.querySelector('article[aria-labelledby="neo-label"] p.micro')?.textContent) })
  await context.close()
}

// 3. service down for good: no request storm
{
  const { page, context, counts } = await newPage(browser, { width: 1366, height: 768, scenario: 'allDown' })
  await page.clock.install({ time: new Date('2026-12-14T10:00:00Z') })
  await page.goto(BASE)
  await page.clock.runFor(3000)
  const a = { apod: counts.apod, neo: counts.neo }
  for (let i = 0; i < 6; i++) {
    await page.clock.fastForward(11 * 60 * 1000)
    await page.clock.runFor(1500)
  }
  note('down-1h', { before: a, after: { apod: counts.apod, neo: counts.neo }, ...(await chips(page)) })
  await context.close()
}
await browser.close()
