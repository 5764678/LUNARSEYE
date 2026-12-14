import { chromium, newPage, PREVIEW, OUT, sleep } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const CAP3 = 'http://127.0.0.1:4932/'
const browser = await chromium.launch()
const res = []

// ---- A. bitmap vs css vs device pixels for each DPR, desktop and phone, still frame (reduced motion) and animated
for (const cfg of [
  { name: 'desktop1366', width: 1366, height: 768, touch: false },
  { name: 'phone390', width: 390, height: 844, touch: true },
]) {
  for (const dpr of [1, 2, 3]) {
    const { context, page } = await newPage(browser, { width: cfg.width, height: cfg.height, dpr, touch: cfg.touch })
    await page.goto(PREVIEW, { waitUntil: 'load' })
    await sleep(1200)
    const r = await page.evaluate(() => {
      const c = document.querySelector('canvas.scene-canvas')
      const b = c.getBoundingClientRect()
      return { cssW: b.width, cssH: b.height, bmpW: c.width, bmpH: c.height, dpr: devicePixelRatio, innerH: innerHeight }
    })
    const devW = Math.round(r.cssW * r.dpr), devH = Math.round(r.cssH * r.dpr)
    res.push({ cfg: cfg.name, dpr, ...r, deviceW: devW, deviceH: devH, bitmapOverDevice: +(r.bmpW / devW).toFixed(3), bitmapMegapixels: +((r.bmpW * r.bmpH) / 1e6).toFixed(2) })
    await context.close()
  }
}
console.table(res)
writeFileSync(`${OUT}/t1a.json`, JSON.stringify(res, null, 1))

// ---- B. real-app sharpness: DPR 3 still frame, cap 2 (shipped) vs cap 3 (patched copy of dist, qa-only)
async function stillGray(url, dpr, theme) {
  const { context, page } = await newPage(browser, { width: 800, height: 600, dpr, theme, reduced: true, instr: false })
  await page.goto(url, { waitUntil: 'load' })
  await sleep(1500)
  // hide DOM so only canvas + background remain
  await page.addStyleTag({ content: 'header,main,footer,.glow-layer{visibility:hidden!important}' })
  await sleep(300)
  const bmp = await page.evaluate(() => { const c = document.querySelector('canvas.scene-canvas'); return [c.width, c.height] })
  const buf = await page.screenshot({ type: 'png' })
  await context.close()
  return { buf, bmp }
}
// edge sharpness: ratio of strong-gradient pixels; use sharp-ish 'p99 gradient / p99.9 intensity'
import { createRequire } from 'node:module'
const require = createRequire('/opt/node22/lib/node_modules/')
let PNG
try { PNG = require('pngjs').PNG } catch { PNG = null }
console.log('pngjs available:', !!PNG)
await browser.close()
