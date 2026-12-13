const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => logs.push(m.type()+': '+m.text().slice(0,200)));
  page.on('pageerror', e => logs.push('pageerror: '+e.message.slice(0,200)));
  const t0 = Date.now();
  await page.goto('https://lunarseye.onrender.com/illumination', { waitUntil: 'networkidle', timeout: 120000 });
  console.log('loaded in', Date.now()-t0, 'ms; title:', await page.title());
  await page.waitForSelector('svg.sky-chart', { timeout: 120000 });
  const info = await page.evaluate(() => {
    const svg = document.querySelector('svg.sky-chart');
    const r = svg.getBoundingClientRect();
    return { w: r.width, h: r.height, paths: svg.querySelectorAll('path').length, texts: [...svg.querySelectorAll('text')].map(t=>t.textContent) };
  });
  console.log(JSON.stringify(info));
  console.log(logs.slice(0,10).join('\n'));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
