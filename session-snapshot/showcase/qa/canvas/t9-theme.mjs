import { chromium, newPage, PREVIEW, sleep, scrollToEl, pct, r1 } from './lib.mjs'
const browser = await chromium.launch()
for (const [label, id, f] of [['hero (canvas running)', 'mission', 0], ['bento (canvas paused)', 'telemetry', 0.3], ['orbit 50% (canvas running)', 'orbit', 0.5]]) {
  const { context, page } = await newPage(browser, { width: 1440, height: 900 })
  await page.goto(PREVIEW, { waitUntil: 'load' })
  await sleep(1500)
  await scrollToEl(page, id, f)
  await sleep(6000)
  const rows = []
  for (let i = 0; i < 6; i++) {
    const r = await page.evaluate(async () => {
      const iv = []
      let last = performance.now()
      let run = true
      const tick = (t) => { iv.push(t - last); last = t; if (run) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      await new Promise((r) => setTimeout(r, 60))
      document.querySelector('[role="switch"]').click()
      await new Promise((r) => setTimeout(r, 900))
      run = false
      return iv.slice(1)
    })
    rows.push(r)
    await sleep(700)
  }
  const tween = rows.map((r) => r.slice(4, 4 + 33)) // frames covering the 500 ms tween
  const all = tween.flat()
  console.log(label.padEnd(28), 'frames in 0.5 s tween windows:', all.length, 'p50', r1(pct(all, 0.5)), 'p95', r1(pct(all, 0.95)), 'max', r1(Math.max(...all)), '>25ms:', all.filter((x) => x > 25).length, '>40ms:', all.filter((x) => x > 40).length)
  await context.close()
}
await browser.close()
