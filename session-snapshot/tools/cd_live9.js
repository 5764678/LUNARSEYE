const { chromium } = require('playwright');
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  for (const path of ['/', '/illumination', '/terrain', '/compare', '/data']) {
    const page = await ctx.newPage();
    await page.goto('https://lunarseye.onrender.com' + path, { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => {
      const kinds = {};
      document.querySelectorAll('.ev').forEach(e => { const t = e.textContent.trim(); kinds[t] = (kinds[t]||0)+1; });
      const nc = document.querySelectorAll('abbr.nc').length;
      const inspects = document.querySelectorAll('button.inspect').length;
      const chipsInHeadingsOfTables = document.querySelectorAll('table').length;
      return { kinds, nc, inspects, tables: chipsInHeadingsOfTables, title: document.title };
    });
    console.log(path.padEnd(14), JSON.stringify(m));
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
