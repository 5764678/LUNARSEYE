// Throw-away dev stub: a generated cosmic gradient so the card has something to render until the real asset lands.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const require = createRequire('/opt/node22/lib/node_modules/')
const { chromium } = require('playwright')
const browser = await chromium.launch()
const page = await browser.newPage()
const out = await page.evaluate(() => {
  const W = 2400, H = 1350
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#05060d'; g.fillRect(0, 0, W, H)
  const blobs = [[0.28, 0.62, 0.55, '40,70,190'], [0.7, 0.35, 0.5, '190,90,40'], [0.5, 0.5, 0.7, '60,40,120']]
  for (const [x, y, r, rgb] of blobs) {
    const gr = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * W * 0.5)
    gr.addColorStop(0, `rgba(${rgb},0.55)`); gr.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
  }
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.8})`
    const r = rnd() * rnd() * 2.4 + 0.3
    g.beginPath(); g.arc(rnd() * W, rnd() * H, r, 0, 6.2832); g.fill()
  }
  const jpg = c.toDataURL('image/jpeg', 0.82)
  const t = document.createElement('canvas'); t.width = 1; t.height = 1
  t.getContext('2d').drawImage(c, 0, 0, 1, 1)
  const avg = Array.from(t.getContext('2d').getImageData(0, 0, 1, 1).data.slice(0, 3))
  const l = document.createElement('canvas'); l.width = 24; l.height = 14
  l.getContext('2d').drawImage(c, 0, 0, 24, 14)
  return { jpg, avg, lqip: l.toDataURL('image/jpeg', 0.5), W, H }
})
writeFileSync('_dev-stubs/apod-fallback.jpg', Buffer.from(out.jpg.split(',')[1], 'base64'))
writeFileSync('_dev-stubs/fallback-meta.json', JSON.stringify({
  id: 'stub', title: 'Reference sky (development stub)', credit: 'Generated placeholder', source_url: 'https://apod.nasa.gov/apod/',
  license: 'n/a', date_retrieved: '2026-12-13', width: out.W, height: out.H, average_rgb: out.avg, lqip: out.lqip,
  alt: 'A field of stars in front of soft blue and amber nebula clouds.', caption: 'Development stub. Replaced by the public-domain NASA image from the assets hand-off.',
  object_position: '50% 50%',
}, null, 2))
await browser.close()
console.log('stub ok', out.avg, out.lqip.length)
