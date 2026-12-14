import { chromium, newPage } from './harness.mjs'
const browser = await chromium.launch()
// per-section frame pacing with rAF-driven scroll at ~900px/s (sandbox = software raster, relative numbers only)
{
  const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
  await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' })
  await page.waitForTimeout(1800)
  const secs = await page.evaluate(() => { const t = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY); return { hero: [0, t('orbit')], track: [t('orbit'), t('telemetry')], bento: [t('telemetry'), t('missions')], missions: [t('missions'), document.documentElement.scrollHeight - innerHeight] } })
  for (const [name, [a, b]] of Object.entries(secs)) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), a)
    await page.waitForTimeout(1500)
    const r = await page.evaluate(([a, b]) => new Promise((res) => {
      const f = []; let p = performance.now(); const t0 = p; const speed = 900
      const step = (n) => { f.push(n - p); p = n; const y = a + (n - t0) / 1000 * speed; if (y >= b) return res(f.slice(3)); scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(step) }
      requestAnimationFrame(step)
    }), [a, b])
    const s = [...r].sort((x, y) => x - y); const q = (p) => +s[Math.floor(p * (s.length - 1))].toFixed(1)
    console.log(name.padEnd(9), 'frames', s.length, 'p50', q(0.5), 'p95', q(0.95), 'p99', q(0.99), 'max', q(1), '>20ms', s.filter((x) => x > 20).length, '>34ms', s.filter((x) => x > 34).length)
  }
  await page.context().close()
}
// deep links + reload restoration
{
  for (const h of ['#orbit', '#telemetry', '#missions']) {
    const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
    await page.goto('http://127.0.0.1:4733/' + h, { waitUntil: 'load' })
    await page.waitForTimeout(2200)
    const r = await page.evaluate(() => ({ y: Math.round(scrollY), ops: [...document.querySelectorAll('.callout')].map((c) => +(+getComputedStyle(c).opacity).toFixed(2)) }))
    console.log('deep link', h, JSON.stringify(r))
    await page.context().close()
  }
  const { page } = await newPage(browser, { width: 1366, height: 768, theme: 'dark', scenario: 'ok' })
  await page.goto('http://127.0.0.1:4733/', { waitUntil: 'load' }); await page.waitForTimeout(1500)
  await page.evaluate(() => scrollTo({ top: 1700, behavior: 'instant' })); await page.waitForTimeout(800)
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200)
  console.log('reload at y=1700 ->', JSON.stringify(await page.evaluate(() => ({ y: Math.round(scrollY), ops: [...document.querySelectorAll('.callout')].map((c) => +(+getComputedStyle(c).opacity).toFixed(2)) }))))
  await page.context().close()
}
await browser.close()
