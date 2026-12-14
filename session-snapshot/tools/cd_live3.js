const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const DATA = '/tmp/claude-0/s/394161030896/scratchpad/data/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 3300 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const all0 = JSON.parse(fs.readFileSync(DATA+'compare-all-0.json','utf8'));
  const ids = all0.rows.map(r => r.site_id);
  await page.route('**/api/v1/compare**', async route => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(all0) });
  });
  await page.goto('https://lunarseye.onrender.com/compare?sites='+ids.join(','), { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 120000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT+'d9-full.png' });
  const info = await page.evaluate(() => { const t = document.querySelector('.card.table-scroll'); return {sw: t.scrollWidth, cw: t.clientWidth, ths: document.querySelectorAll('table.compare th.site-col').length}; });
  console.log('DESKTOP 9-site matrix', JSON.stringify(info));
  await ctx.close();
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
