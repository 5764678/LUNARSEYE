import { chromium, newPage, PREVIEW, DEV, OUT, sleep, scrollToEl } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] })

async function allocRun(url, label, id, frac, seconds) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(1500)
  await scrollToEl(page, id, frac)
  await sleep(6500) // let every scroll spring settle (velocity spring needs ~4 s)
  const cdp = await context.newCDPSession(page)
  await cdp.send('HeapProfiler.enable')
  await cdp.send('HeapProfiler.collectGarbage')
  const a = await page.evaluate(() => window.__qa.snap())
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
  await sleep(seconds * 1000)
  const { profile } = await cdp.send('HeapProfiler.stopSampling')
  const b = await page.evaluate(() => window.__qa.snap())
  const frames = b.clear - a.clear
  const flat = new Map()
  let total = 0
  const walk = (n) => {
    const self = n.selfSize
    total += self
    if (self) {
      const k = `${n.callFrame.functionName || '(anon)'} @ ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`
      flat.set(k, (flat.get(k) || 0) + self)
    }
    n.children.forEach(walk)
  }
  walk(profile.head)
  const top = [...flat].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${(v / 1024).toFixed(1)} KB  ${k}`)
  const r = { label, seconds, engineFrames: frames, totalKB: +(total / 1024).toFixed(1), KBperSec: +(total / 1024 / seconds).toFixed(1), bytesPerFrame: frames ? Math.round(total / frames) : null, top }
  console.log(JSON.stringify(r, null, 1))
  await context.close()
  return r
}
const out = []
out.push(await allocRun(DEV, 'DEV orbit stage 2 (canvas running)', 'orbit', 0.5, 10))
out.push(await allocRun(DEV, 'DEV bento (canvas paused)', 'telemetry', 0.3, 10))
out.push(await allocRun(PREVIEW, 'PROD orbit stage 2 (canvas running)', 'orbit', 0.5, 10))
out.push(await allocRun(PREVIEW, 'PROD bento (canvas paused)', 'telemetry', 0.3, 10))
writeFileSync(`${OUT}/t6.json`, JSON.stringify(out, null, 1))
await browser.close()
