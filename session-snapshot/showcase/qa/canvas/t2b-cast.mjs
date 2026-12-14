import { chromium, newPage, PREVIEW, OUT, sleep } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1280, height: 720, dpr: 1, instr: false })
await page.goto(PREVIEW, { waitUntil: 'load' })
await sleep(1500)
const cdp = await context.newCDPSession(page)
const frames = []
cdp.on('Page.screencastFrame', async (f) => {
  frames.push({ t: f.metadata.timestamp, data: f.data, w: f.metadata.deviceWidth, h: f.metadata.deviceHeight })
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
await sleep(300)
const t0 = Date.now()
for (let i = 0; i < 60; i++) {
  await page.setViewportSize({ width: 1000 + ((i * 53) % 420), height: 600 + ((i * 37) % 260) })
  await sleep(16)
}
await sleep(500)
await cdp.send('Page.stopScreencast')
console.log('frames', frames.length, 'span ms', Date.now() - t0)
frames.forEach((f, i) => writeFileSync(`${OUT}/cast/f${String(i).padStart(3, '0')}.jpg`, Buffer.from(f.data, 'base64')))
writeFileSync(`${OUT}/cast/meta.json`, JSON.stringify(frames.map((f) => ({ t: f.t, w: f.w, h: f.h }))))
await browser.close()
