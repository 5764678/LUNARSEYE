import fs from 'node:fs'
import path from 'node:path'
const root = '/tmp/claude-0/s/394161030896/scratchpad/showcase/app/src'
const files = []
;(function walk(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else if(/\.(ts|tsx)$/.test(e.name)) files.push(p) } })(root)
const src = Object.fromEntries(files.map(f=>[f,fs.readFileSync(f,'utf8')]))
for (const f of files) {
  const re = /export\s+(?:async\s+)?(?:const|function|class|interface|type|enum)\s+([A-Za-z0-9_]+)/g
  let m
  while ((m = re.exec(src[f]))) {
    const name = m[1]
    let uses = 0
    for (const g of files) { if (g===f) continue; const r = new RegExp('\\b'+name+'\\b','g'); uses += (src[g].match(r)||[]).length }
    const self = (src[f].match(new RegExp('\\b'+name+'\\b','g'))||[]).length
    if (uses===0) console.log(path.relative(root,f), name, 'external-uses=0', 'self-refs='+self)
  }
}
