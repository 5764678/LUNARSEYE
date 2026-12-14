import { readFileSync, existsSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium, mkPage, snap, gotoTele, real, json, text, sleep, ISS_WTIA, handlers } from './lib.mjs'
const DIST = '/tmp/claude-0/s/394161030896/scratchpad/showcase/app/dist'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' }
const ORIGIN = 'https://showcase.test'
const b = await chromium.launch()
const out = {}
async function run(label, hs, { wait = 7000, control = false } = {}) {
  const { page, context, logs, counts, failed, reqLog } = await mkPage(b, { h: hs, protocolUrl: ORIGIN })
  await context.route(`${ORIGIN}/**`, (route) => {
    let p = new URL(route.request().url()).pathname
    if (p.endsWith('/')) p += 'index.html'
    const f = join(DIST, p)
    if (!existsSync(f)) return route.fulfill({ status: 404, body: 'nf' })
    return route.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? 'application/octet-stream', body: readFileSync(f) })
  })
  const allReq = []
  page.on('request', (r) => allReq.push(r.url()))
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load' })
  const proto = await page.evaluate(() => location.protocol)
  await page.waitForTimeout(wait)
  await gotoTele(page, { settleMs: 600 })
  const s = await snap(page)
  let controlResult = null
  if (control) {
    // what Chrome does if the app ever tried the http feed from this https page
    controlResult = await page.evaluate(async () => {
      try { const r = await fetch('http://api.open-notify.org/iss-now.json'); return `resolved ${r.status}` } catch (e) { return `rejected: ${e.message}` }
    })
    await page.waitForTimeout(300)
  }
  out[label] = {
    protocol: proto, dot: s.dotLabel, prov: s.prov.iss ?? s.prov['iss-label'], issText: s.issText.slice(0, 160), popover: s.popover,
    openNotifyRequestsMadeByApp: allReq.filter((u) => u.includes('open-notify')).length - (control ? 1 : 0),
    wtiaRequests: allReq.filter((u) => u.includes('wheretheiss')).length,
    cspMetaPresent: await page.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]')),
    logs: logs.slice(0, 6), failedRequests: failed.slice(0, 4), controlResult, apodTitle: s.apodTitle, broken: s.broken, cls: s.cls,
  }
  await context.close()
}
await run('https origin, wheretheiss OK, open-notify would be live', {}, { control: true })
await run('https origin, wheretheiss 503 (only source) ', { iss: (r) => text(r, 'down', 503) })
await run('https origin, wheretheiss hangs (4 s timeout)', { iss: () => new Promise(() => {}) }, { wait: 9000 })
console.log(JSON.stringify(out, null, 1))
await b.close()
