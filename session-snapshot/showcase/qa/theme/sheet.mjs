import { chromium, OUT } from './common.mjs'
import { writeFileSync } from 'node:fs'
const [,, vp, theme, cols, scale, which] = process.argv
const all = ['hero0','hero60','s1','s2','s3','tele1','tele2','tele3','missions','mission1','mission2','mission3','end']
const names = which ? which.split(',') : all
const w = vp === 'd1440' ? 1440 : 390, h = vp === 'd1440' ? 900 : 844
const sc = Number(scale), C = Number(cols)
let html = `<body style="margin:0;background:#777;font:11px monospace;color:#fff"><div style="display:grid;grid-template-columns:repeat(${C},${w*sc}px);gap:4px;padding:4px">`
for (const n of names) html += `<div><div>${n}</div><img src="file://${OUT}/shots/${vp}-${theme}-${n}.png" style="width:${w*sc}px;height:${h*sc}px;display:block"></div>`
html += '</div></body>'
const f = `${OUT}/sheet-${vp}-${theme}${which ? '-x' : ''}.html`
writeFileSync(f, html)
const rows = Math.ceil(names.length / C)
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Math.round(C*(w*sc+4)+8), height: Math.round(rows*(h*sc+22)+8) } })
await p.goto('file://' + f); await p.waitForTimeout(400)
await p.screenshot({ path: f.replace('.html', '.png') }); await b.close()
