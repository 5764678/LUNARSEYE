import { chromium, OUT } from './common.mjs'
import { writeFileSync, readdirSync } from 'node:fs'
const [,, vp, cols, scale] = process.argv
const names = ['hero0','hero60','s1','s2','s3','tele1','tele2','tele3','missions','mission1','mission2','mission3','end']
const w = vp === 'd1440' ? 1440 : 390, h = vp === 'd1440' ? 900 : 844
const sc = Number(scale || 0.3)
let html = `<body style="margin:0;background:#888;font:12px monospace;color:#fff"><table style="border-collapse:collapse">`
for (const n of names) {
  html += `<tr><td style="color:#fff;padding:2px">${n}</td>`
  for (const t of ['dark','light']) html += `<td style="padding:2px"><img src="file://${OUT}/shots/${vp}-${t}-${n}.png" style="width:${w*sc}px;height:${h*sc}px;display:block"></td>`
  html += '</tr>'
}
html += '</table></body>'
writeFileSync(`${OUT}/montage-${vp}.html`, html)
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Math.round(w*sc*2+80), height: Math.round(h*sc*names.length+names.length*8+10) } })
await p.goto(`file://${OUT}/montage-${vp}.html`); await p.waitForTimeout(500)
await p.screenshot({ path: `${OUT}/montage-${vp}.png`, fullPage: true }); await b.close()
