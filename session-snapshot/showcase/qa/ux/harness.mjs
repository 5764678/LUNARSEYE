import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
export const { chromium } = require('playwright')

const S = '/tmp/claude-0/s/394161030896/scratchpad/showcase'
export const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4733/'
export const SHOTS = `${S}/shots`
const sample = (f) => readFileSync(`${S}/samples/${f}`, 'utf8')
const liveImage = readFileSync(`${S}/tests/fixtures/live-mock.jpg`)

const apodOk = JSON.stringify({
  copyright: 'Example Observer',
  date: '2026-12-13',
  explanation:
    'A mocked Astronomy Picture of the Day used by the test harness. Real APOD explanations run to several hundred words and are plain text with no markup, so the card clamps them to three lines and links out to the full entry on the APOD site.',
  hdurl: 'https://apod.nasa.gov/apod/image/2612/Example_4000.jpg',
  media_type: 'image',
  service_version: 'v1',
  title: 'Mocked Nebula In Narrowband Light',
  url: 'https://apod.nasa.gov/apod/image/2612/Example_1024.jpg',
})

/** scenario: ok | apod503 | apod429 | apodVideo | apodVideoThumb | apodImg404 | offline | neoEmpty | issDown | allDown */
export async function installMocks(context, scenario = 'ok') {
  const counts = { apod: 0, neo: 0, iss: 0, img: 0 }
  const json = (route, body, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body })
  await context.route('https://api.nasa.gov/planetary/apod**', (route) => {
    counts.apod++
    if (scenario === 'apod503' || scenario === 'allDown')
      return route.fulfill({ status: 503, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: sample('503-body.sample.txt') })
    if (scenario === 'apod429') return json(route, sample('rate-limit-429.sample.json'), 429)
    if (scenario === 'apodVideo') return json(route, JSON.stringify({ ...JSON.parse(sample('apod.video.sample.json')), thumbnail_url: undefined }))
    if (scenario === 'apodVideoThumb') return json(route, sample('apod.video.sample.json'))
    if (scenario === 'apodImg404') return json(route, apodOk)
    if (scenario === 'offline') return route.abort('internetdisconnected')
    return json(route, apodOk)
  })
  await context.route('https://apod.nasa.gov/apod/image/**', (route) => {
    counts.img++
    if (scenario === 'apodImg404') return route.fulfill({ status: 404, body: 'not found' })
    return route.fulfill({ status: 200, contentType: 'image/jpeg', body: liveImage })
  })
  await context.route('https://img.youtube.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: liveImage }))
  await context.route('https://api.nasa.gov/neo/**', (route) => {
    counts.neo++
    if (scenario === 'allDown') return route.fulfill({ status: 503, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'upstream connect error' })
    if (scenario === 'offline') return route.abort('internetdisconnected')
    if (scenario === 'neoEmpty')
      return json(route, JSON.stringify({ element_count: 0, near_earth_objects: { '2026-12-13': [] } }))
    return json(route, sample('neows.feed.REAL-2026-12-13.json'))
  })
  const issHit = (route) => {
    counts.iss++
    if (scenario === 'issDown' || scenario === 'allDown' || scenario === 'offline') return route.abort('connectionrefused')
    const t = Math.floor(Date.now() / 1000)
    if (route.request().url().includes('open-notify'))
      return json(route, JSON.stringify({ timestamp: t, iss_position: { longitude: '-153.1190', latitude: '-16.5976' }, message: 'success' }))
    const d = JSON.parse(sample('iss.wheretheiss.sample.json'))
    return json(route, JSON.stringify({ ...d, timestamp: t }))
  }
  await context.route('https://api.wheretheiss.at/**', issHit)
  await context.route('http://api.open-notify.org/**', issHit)
  return counts
}

export async function newPage(browser, { width, height, theme = 'dark', dpr = 1, scenario = 'ok', reduced = false, touch = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    colorScheme: theme,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    hasTouch: touch,
    isMobile: touch,
  })
  await context.addInitScript((t) => {
    try { localStorage.setItem('orbital-theme', t) } catch {}
  }, theme)
  const counts = await installMocks(context, scenario)
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`))
  return { context, page, logs, counts }
}

export const settle = (page, ms = 1300) => page.waitForTimeout(ms)

/** scroll positions (px) keyed by name, computed from the live layout */
export async function positions(page) {
  return page.evaluate(() => {
    const vh = window.innerHeight
    const top = (id) => document.getElementById(id)?.getBoundingClientRect().top + window.scrollY
    const h = (id) => document.getElementById(id)?.getBoundingClientRect().height ?? 0
    const track = top('orbit')
    const span = h('orbit') - vh
    const tele = top('telemetry')
    const miss = top('missions')
    const max = document.documentElement.scrollHeight - vh
    return {
      hero0: 0,
      hero60: Math.round(vh * 0.6),
      s1: Math.round(track + span * 0.2),
      s2: Math.round(track + span * 0.55),
      s3: Math.round(track + span * 0.88),
      tele1: Math.round(tele - 56),
      tele2: Math.round(tele + vh * 0.9),
      tele3: Math.round(tele + vh * 1.8),
      missions: Math.round(miss + h('missions') / 2 - vh / 2),
      end: max,
    }
  })
}
