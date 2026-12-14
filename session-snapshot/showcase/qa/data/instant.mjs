import { chromium, mkPage, snap, gotoTele, real, BASE } from './lib.mjs'
const never = () => new Promise(() => {})
const b = await chromium.launch()
const res = {}
for (const [label, cpu, vp] of [['desktop 1366x768, CPU x1', 1, [1366, 768]], ['mobile 390x844, CPU x4', 4, [390, 844]]]) {
  const { page, context, logs, counts } = await mkPage(b, { width: vp[0], height: vp[1], h: { apod: never, neo: never, iss: never, notify: never, img: never }, touch: vp[0] < 500 })
  await page.addInitScript(() => {
    window.__fcp = null
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.name === 'first-contentful-paint' && !window.__fcp) {
        const t = (el) => (el?.textContent ?? '').trim()
        window.__fcp = {
          t: Math.round(e.startTime),
          h1: t(document.querySelector('h1')),
          apodTitle: t(document.querySelector('#apod-title')),
          tnumTotal: document.querySelectorAll('.tnum').length,
          tnumEmpty: [...document.querySelectorAll('.tnum')].filter((n) => t(n) === '').length,
          imgsPending: [...document.images].filter((i) => !i.complete).length,
        }
      }
    }).observe({ type: 'paint', buffered: true })
  })
  const cdp = await context.newCDPSession(page)
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__fcp !== null, null, { timeout: 15000 })
  const fcp = await page.evaluate(() => window.__fcp)
  await page.waitForTimeout(1000)
  // everything is still stalled: the page must be complete without any network answer
  await gotoTele(page, { settleMs: 2200 })
  const s = await snap(page, { openPopover: true })
  const spinners = await page.evaluate(() => ({
    progressbar: document.querySelectorAll('[role="progressbar"]').length,
    ariaBusy: document.querySelectorAll('[aria-busy="true"]').length,
    loadingText: [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /^(loading|please wait)/i.test((e.textContent ?? '').trim())).length,
    skeletonClass: [...document.querySelectorAll('[class]')].filter((e) => /skeleton|spinner|shimmer|animate-spin/.test(e.className.toString())).length,
    emptyTnum: [...document.querySelectorAll('.tnum')].filter((n) => (n.textContent ?? '').trim() === '').length,
    nums: [...document.querySelectorAll('#telemetry .tnum')].map((n) => n.textContent.trim()).slice(0, 12),
    lazyFallbackImg: document.querySelector('article[aria-labelledby="apod-title"] img')?.getAttribute('loading'),
    fallbackImgComplete: document.querySelector('article[aria-labelledby="apod-title"] img')?.complete,
  }))
  await page.screenshot({ path: `shots/instant-${vp[0]}.png` })
  res[label] = { fcp, spinners, dot: s.dotLabel, prov: s.prov, apodTitle: s.apodTitle, apodBadge: s.apodBadge, broken: s.broken, cls: s.cls, popover: s.popover, reqs: { apod: counts.apod, neo: counts.neo, notify: counts.notify, iss: counts.iss }, logs: real(logs).slice(0, 3) }
  await context.close()
}
// lazy fallback image + LQIP: delay only the bundled fallback jpg and look at the card while it is missing
{
  const { page, context } = await mkPage(b, { width: 1366, height: 768, h: { apod: never, neo: never, iss: never, notify: never } })
  await context.route('**/img/apod-fallback.jpg', async (r) => { await new Promise((x) => setTimeout(x, 4000)); r.continue() })
  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForTimeout(300)
  await gotoTele(page, { settleMs: 1200 })
  await page.screenshot({ path: 'shots/instant-lqip-1366.png' })
  res.lqip = await page.evaluate(() => { const i = document.querySelector('article[aria-labelledby="apod-title"] img'); return { complete: i.complete, nw: i.naturalWidth, bg: getComputedStyle(i.closest('article')).backgroundColor } })
  await page.waitForTimeout(4000)
  res.lqipAfter = await page.evaluate(() => { const i = document.querySelector('article[aria-labelledby="apod-title"] img'); return { complete: i.complete, nw: i.naturalWidth } })
  await context.close()
}
console.log(JSON.stringify(res, null, 1))
await b.close()
