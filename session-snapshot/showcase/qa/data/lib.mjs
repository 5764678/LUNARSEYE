import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
export const { chromium } = require('playwright')

export const S = '/tmp/claude-0/s/394161030896/scratchpad/showcase'
export const D = `${S}/qa/data`
export const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4391/'
export const DEV = process.env.DEV_URL ?? 'http://127.0.0.1:5391/'
const sample = (f) => readFileSync(`${S}/samples/${f}`, 'utf8')
export const liveImage = readFileSync(`${D}/live-mock.jpg`)
export const NEO_REAL = sample('neows.feed.REAL-2026-12-13.json')
export const ISS_WTIA = JSON.parse(sample('iss.wheretheiss.sample.json'))
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const CORS = { 'access-control-allow-origin': '*' }
export const APOD_OK = {
  copyright: 'Example Observer',
  date: '2026-12-14',
  explanation:
    'A mocked Astronomy Picture of the Day used by the QA harness. Real APOD explanations run to several hundred words and are plain text with no markup, so the card clamps them to three lines and links out to the full entry on the APOD site. '.repeat(2),
  hdurl: 'https://apod.nasa.gov/apod/image/2612/Example_4000.jpg',
  media_type: 'image',
  service_version: 'v1',
  title: 'QA Mocked Nebula In Narrowband Light',
  url: 'https://apod.nasa.gov/apod/image/2612/Example_1024.jpg',
}

// ------------------------------------------------------------------ route helpers
export const json = (route, body, status = 200, extra = {}) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { ...CORS, ...extra },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
export const text = (route, body, status = 200, ct = 'text/plain', extra = {}) =>
  route.fulfill({ status, contentType: ct, headers: { ...CORS, ...extra }, body })

export const handlers = {
  apod: (route) => json(route, APOD_OK),
  neo: (route) => json(route, NEO_REAL),
  iss: (route) => json(route, { ...ISS_WTIA, timestamp: Math.floor(Date.now() / 1000) }),
  notify: (route) => json(route, { timestamp: Math.floor(Date.now() / 1000), iss_position: { longitude: '-153.1190', latitude: '-16.5976' }, message: 'success' }),
  img: (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: liveImage }),
}

/**
 * Creates a context with all NASA hosts intercepted. `h` overrides individual handlers. Anything that
 * is not intercepted and leaves the origin is aborted so the sandbox can never hit a real API.
 */
export async function mkPage(browser, { width = 1366, height = 768, theme = 'dark', dpr = 1, h = {}, seed = null, touch = false, base = BASE, protocolUrl = null, extraInit = null } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    colorScheme: theme,
    hasTouch: touch,
    isMobile: touch,
  })
  await context.addInitScript((t) => {
    try { localStorage.setItem('orbital-theme', t) } catch {}
  }, theme)
  if (seed) await context.addInitScript(seed.fn, seed.arg)
  await context.addInitScript(() => {
    window.__cls = 0
    window.__shifts = []
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (e.hadRecentInput) continue
          window.__cls += e.value
          window.__shifts.push({ t: Math.round(e.startTime), v: Number(e.value.toFixed(5)), nodes: (e.sources || []).map((s) => (s.node?.className?.toString?.() || s.node?.nodeName || '?').slice(0, 60)) })
        }
      }).observe({ type: 'layout-shift', buffered: true })
    } catch {}
  })
  if (extraInit) await context.addInitScript(extraInit)
  const hh = { ...handlers, ...h }
  const counts = { apod: 0, neo: 0, iss: 0, notify: 0, img: 0, other: [] }
  const reqLog = []
  const wrap = (key) => async (route) => {
    counts[key]++
    reqLog.push({ t: Date.now(), key, url: route.request().url().slice(0, 100) })
    try {
      await hh[key](route, route.request(), counts[key])
    } catch (e) {
      if (!/closed|aborted|disposed|Target/i.test(String(e))) console.error('handler error', key, String(e).slice(0, 120))
    }
  }
  await context.route('https://api.nasa.gov/planetary/apod**', wrap('apod'))
  await context.route('https://api.nasa.gov/neo/**', wrap('neo'))
  await context.route('https://api.wheretheiss.at/**', wrap('iss'))
  await context.route('http://api.open-notify.org/**', wrap('notify'))
  await context.route(/^https:\/\/(apod\.nasa\.gov|img\.youtube\.com|example-img\.test)\/.*/, wrap('img'))
  // whitelist the app origins, abort everything else that would leave the sandbox
  await context.route(
    (u) => !/^(http:\/\/127\.0\.0\.1|http:\/\/localhost|data:|blob:)/.test(u.href) && !/api\.nasa\.gov|api\.wheretheiss\.at|api\.open-notify\.org|apod\.nasa\.gov|img\.youtube\.com|example-img\.test/.test(u.href) && !(protocolUrl && u.href.startsWith(protocolUrl)),
    (route) => { counts.other.push(route.request().url().slice(0, 100)); return route.abort('blockedbyclient') },
  )
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text().slice(0, 240)}`) })
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message.slice(0, 240)}`))
  const failed = []
  page.on('requestfailed', (r) => failed.push(`${r.url().slice(0, 90)} ${r.failure()?.errorText}`))
  return { context, page, logs, counts, reqLog, failed }
}

/** DOM facts the report needs. All selectors come from the shipped components. */
export async function snap(page, { openPopover = true } = {}) {
  const base = await page.evaluate(() => {
    const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
    const dotBtn = document.querySelector('button[aria-label^="Data status"]')
    const dotSpan = dotBtn?.querySelector('span[aria-hidden]')
    const articles = [...document.querySelectorAll('#telemetry article')]
    const prov = {}
    for (const a of articles) {
      const id = a.getAttribute('aria-labelledby')
      prov[id] = t(a.querySelector('.micro.inline-flex'))
    }
    const apod = document.querySelector('article[aria-labelledby="apod-title"]')
    const imgs = apod ? [...apod.querySelectorAll('img')] : []
    const neo = document.querySelector('article[aria-labelledby="neo-label"]')
    const iss = document.querySelector('article[aria-labelledby="iss-label"]')
    const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc !== '').map((i) => i.src.slice(0, 80))
    const rect = (el) => {
      if (!el) return null
      const w = el.parentElement
      return { x: w.offsetLeft, y: w.offsetTop, w: el.offsetWidth, h: el.offsetHeight }
    }
    return {
      dotLabel: dotBtn?.getAttribute('aria-label') ?? null,
      dotClass: dotSpan?.className ?? null,
      dotText: t(dotBtn),
      srStatus: t(document.querySelector('[role="status"]')),
      prov,
      apodTitle: t(document.querySelector('#apod-title')),
      apodBadge: t(apod?.querySelector('.rounded-full.bg-black\\/60')),
      apodNote: t([...(apod?.querySelectorAll('p') ?? [])].find((p) => /video|still frame/i.test(p.textContent ?? ''))),
      apodImgs: imgs.map((i) => ({ src: i.src.replace(location.origin, '').slice(0, 60), op: getComputedStyle(i).opacity, nw: i.naturalWidth, alt: i.alt.slice(0, 40) })),
      apodLink: apod?.querySelector('a')?.getAttribute('href') ?? null,
      neoText: t(neo),
      issText: t(iss),
      broken,
      cls: Number(window.__cls.toFixed(5)),
      shifts: window.__shifts.slice(0, 6),
      rects: {
        apod: rect(apod), neo: rect(neo), iss: rect(iss),
        rover: rect(articles[3]),
        telemetryH: document.getElementById('telemetry').offsetHeight, missionsH: document.getElementById('missions').offsetHeight,
        footerH: document.querySelector('footer').offsetHeight, doc: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      },
    }
  })
  if (openPopover) {
    const btn = page.locator('button[aria-label^="Data status"]')
    try {
      await btn.click({ timeout: 2000 })
      await page.waitForTimeout(250)
      base.popover = await page.evaluate(() => {
        const li = [...document.querySelectorAll('[role="dialog"] li, [role="tooltip"] li, #telemetry ~ * li')]
        const pop = document.getElementById(document.querySelector('button[aria-label^="Data status"]')?.getAttribute('aria-describedby') ?? '')
        return pop ? [...pop.querySelectorAll('li')].map((l) => l.textContent.trim()) : li.map((l) => l.textContent.trim()).slice(0, 3)
      })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
    } catch (e) {
      base.popover = `ERR ${String(e).slice(0, 80)}`
    }
  }
  return base
}

export async function gotoTele(page, { settleMs = 1200 } = {}) {
  const y = await page.evaluate(() => document.getElementById('telemetry').getBoundingClientRect().top + scrollY)
  await page.evaluate((yy) => window.scrollTo({ top: yy - 56, behavior: 'instant' }), y)
  await page.waitForTimeout(settleMs)
  return y
}

export const real = (logs) => logs.filter((l) => !/Failed to load resource|net::ERR|ERR_ABORTED/.test(l))
