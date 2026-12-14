import { chromium, OUT, sleep } from './lib.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
await page.goto('about:blank')
const res = await page.evaluate(async () => {
  const W = 2880, H = 1800, dpr = 2
  const c = document.createElement('canvas'); c.width = W; c.height = H
  document.body.appendChild(c)
  const ctx = c.getContext('2d', { willReadFrequently: false })
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const cssW = W / dpr, cssH = H / dpr
  const sprite = (size, stops) => { const s = document.createElement('canvas'); s.width = s.height = size; const g = s.getContext('2d'); const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return s }
  const glow = sprite(256, [[0, 'rgba(0,113,227,0)'], [0.59, 'rgba(0,113,227,0.5)'], [0.7, 'rgba(0,113,227,0.18)'], [1, 'rgba(0,113,227,0)']])
  const disc = sprite(256, [[0, 'rgba(0,113,227,0.2)'], [1, 'rgba(255,255,255,0.05)']])
  const flush = () => ctx.getImageData(0, 0, 1, 1)
  const time = (name, fn, n = 25) => { fn(); flush(); const t0 = performance.now(); for (let i = 0; i < n; i++) { fn(); flush() } return [name, +(((performance.now() - t0) / n)).toFixed(2)] }
  const hush = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, 0, cssW * 0.5, cssH * 0.5, Math.max(cssW * 0.42, cssH * 0.34))
  hush.addColorStop(0, 'rgba(0,0,0,1)'); hush.addColorStop(0.55, 'rgba(0,0,0,0.55)'); hush.addColorStop(1, 'rgba(0,0,0,0)')
  const out = []
  out.push(time('empty flush (baseline)', () => {}))
  out.push(time('clearRect full', () => ctx.clearRect(0, 0, cssW, cssH)))
  out.push(time('hush: destination-out gradient fillRect FULL canvas', () => { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.6; ctx.fillStyle = hush; ctx.fillRect(0, 0, cssW, cssH); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 }))
  const r = Math.max(cssW * 0.42, cssH * 0.34)
  out.push(time('hush: same gradient, fillRect clipped to its 2r box', () => { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.6; ctx.fillStyle = hush; ctx.fillRect(cssW * 0.5 - r, cssH * 0.5 - r, 2 * r, 2 * r); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 }))
  out.push(time('glow sprite 256px -> 1745 css px (hero size), alpha', () => { ctx.globalAlpha = 0.8; ctx.drawImage(glow, cssW / 2 - 872, cssH * 0.9 - 872, 1745, 1745); ctx.globalAlpha = 1 }))
  out.push(time('disc: destination-out arc r=513', () => { ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(cssW / 2, cssH * 0.95, 513, 0, 6.283); ctx.fillStyle = '#000'; ctx.fill(); ctx.globalCompositeOperation = 'source-over' }))
  out.push(time('disc sprite 256 -> 1026 css px', () => { ctx.globalAlpha = 1; ctx.drawImage(disc, cssW / 2 - 513, cssH * 0.95 - 513, 1026, 1026) }))
  out.push(time('520 particle segments x3 passes (strokes)', () => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.globalAlpha = 0.5; for (let b = 0; b < 3; b++) { ctx.beginPath(); for (let i = 0; i < 520; i++) { const x = (i * 97) % cssW, y = (i * 53) % cssH; ctx.moveTo(x, y); ctx.lineTo(x + 3, y + 2) } ctx.stroke() } ctx.globalAlpha = 1 }))
  out.push(time('globe mesh ~2600 segments (back+front strokes)', () => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.globalAlpha = 0.4; for (let p = 0; p < 2; p++) { ctx.beginPath(); for (let l = 0; l < 27; l++) { ctx.moveTo(300 + l * 5, 300); for (let i = 0; i < 48; i++) ctx.lineTo(300 + l * 5 + Math.sin(i / 7) * 200, 300 + i * 12) } ctx.stroke() } ctx.globalAlpha = 1 }))
  return out
})
console.log('micro-benchmark on a 2880x1800 canvas (1440x900 css @ dpr2), software raster, forced flush each iteration');
for (const [n, ms] of res) console.log(String(ms).padStart(7), 'ms', ' ', n)
await browser.close()
