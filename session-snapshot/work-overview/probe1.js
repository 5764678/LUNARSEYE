const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type()==='error' || m.type()==='warning') errors.push(m.type()+': '+m.text().slice(0,200)); });
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'live-overview-1440x900.png' });
  // Collect text of key regions
  const txt = await page.evaluate(() => document.body.innerText.slice(0, 3000));
  console.log(txt);
  console.log('ERRORS', JSON.stringify(errors.slice(0,10)));
  // canvas size
  const cv = await page.evaluate(() => { const c = document.querySelector('canvas'); if(!c) return null; const r=c.getBoundingClientRect(); return {w:r.width,h:r.height,cw:c.width,ch:c.height}; });
  console.log('canvas', JSON.stringify(cv));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
