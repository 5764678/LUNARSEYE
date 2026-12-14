import { chromium, newPage, PREVIEW, sleep, scrollToEl } from './lib.mjs'
const browser = await chromium.launch()
async function gcRun(label, id, frac, seconds) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  await scrollToEl(page, id, frac)
  await sleep(6500)
  const cdp = await context.newCDPSession(page)
  const events = []
  cdp.on('Tracing.dataCollected', (d) => events.push(...d.value))
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r))
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['v8', 'v8.gc', 'devtools.timeline', 'disabled-by-default-v8.gc'] }, transferMode: 'ReportEvents' })
  const a = await page.evaluate(() => window.__qa.snap())
  await sleep(seconds * 1000)
  const b = await page.evaluate(() => window.__qa.snap())
  await cdp.send('Tracing.end')
  await done
  const gcs = events.filter((e) => /GC|MinorGC|MajorGC|Scaveng/i.test(e.name) && e.ph === 'X' && e.dur !== undefined && /^(V8\.GC_(SCAVENGER|MC_)|MinorGC|MajorGC|V8\.GCScavenger|V8\.GCFinalizeMC|GCEvent)/.test(e.name) || ['MinorGC', 'MajorGC', 'V8.GCScavenger', 'V8.GC_SCAVENGER_PARALLEL'].includes(e.name))
  const names = {}
  for (const e of events) if (/gc|scaveng/i.test(e.name)) names[e.name] = (names[e.name] || 0) + 1
  const minor = events.filter((e) => e.name === 'MinorGC' || e.name === 'V8.GC_SCAVENGER' || e.name === 'V8.GCScavenger')
  const major = events.filter((e) => e.name === 'MajorGC')
  const sum = (arr) => +(arr.reduce((s, e) => s + (e.dur || 0), 0) / 1000).toFixed(2)
  console.log(label, JSON.stringify({ seconds, engineFrames: b.clear - a.clear, minorGC: minor.length, minorMs: sum(minor), majorGC: major.length, majorMs: sum(major), nameHistogram: names }))
  await context.close()
}
await gcRun('orbit stage 2 (canvas running)', 'orbit', 0.5, 30)
await gcRun('bento (canvas paused)', 'telemetry', 0.3, 30)
await browser.close()
