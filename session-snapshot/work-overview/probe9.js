const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const msgs = [], bad = [], big = [];
  page.on('console', m => { if (['error','warning'].includes(m.type())) msgs.push(m.type()+': '+m.text().slice(0,160)); });
  page.on('pageerror', e => msgs.push('pageerror: '+String(e).slice(0,160)));
  page.on('response', async r => {
    const s = r.status();
    if (s >= 400) bad.push(s+' '+r.url());
    const len = Number(r.headers()['content-length']||0);
    if (len > 300000) big.push(Math.round(len/1024)+' KB '+r.url().replace('https://lunarseye.onrender.com',''));
  });
  const t0 = Date.now();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  console.log('networkidle after', Date.now()-t0, 'ms');
  await page.waitForTimeout(2500);
  console.log('console:', JSON.stringify(msgs.slice(0,8)));
  console.log('bad responses:', JSON.stringify(bad.slice(0,8)));
  console.log('big responses:', JSON.stringify(big.slice(0,12)));
  const nav = await page.evaluate(() => performance.getEntriesByType('navigation')[0].toJSON ? {dcl: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd), load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)} : null);
  console.log('timing', JSON.stringify(nav));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
