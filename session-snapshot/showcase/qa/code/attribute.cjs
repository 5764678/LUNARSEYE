const fs=require('fs');
const {SourceMapConsumer}=require('/tmp/claude-0/s/394161030896/scratchpad/showcase/app/node_modules/source-map-js');
const dir='/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/code/dist-map/assets/';
const js=fs.readdirSync(dir).find(f=>f.endsWith('.js'));
const code=fs.readFileSync(dir+js,'utf8');const lines=code.split('\n');
const map=JSON.parse(fs.readFileSync(dir+js+'.map','utf8'));
const c=new SourceMapConsumer(map);
const maps=[];c.eachMapping(m=>maps.push(m));
const sizes={};
for(let i=0;i<maps.length;i++){
  const m=maps[i];const n=maps[i+1];
  let len;
  if(n&&n.generatedLine===m.generatedLine) len=n.generatedColumn-m.generatedColumn;
  else len=(lines[m.generatedLine-1]||'').length-m.generatedColumn;
  const s=m.source||'(none)';
  let key=s.replace(/^(\.\.\/)+/,'');
  const nm=key.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
  key=nm?'pkg:'+nm[1]:'src:'+key.replace(/^.*?src\//,'');
  sizes[key]=(sizes[key]||0)+len;
}
const tot=Object.values(sizes).reduce((a,b)=>a+b,0);
const sorted=Object.entries(sizes).sort((a,b)=>b[1]-a[1]);
console.log('total attributed',tot,'file',code.length);
for(const [k,v] of sorted.slice(0,30)) console.log(String(v).padStart(8),(v/tot*100).toFixed(1).padStart(5)+'%',k);
// lucide icons present
const luc=sorted.filter(([k])=>k.includes('lucide'));
console.log('lucide total',luc.reduce((a,[,v])=>a+v,0));
